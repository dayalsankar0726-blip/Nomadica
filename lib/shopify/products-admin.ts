// lib/shopify/products-admin.ts
//
// Reads and writes Shopify products for the content admin through the Admin API
// (see lib/shopify/admin.ts, server only). Needs the scopes read_products, write_products,
// read_inventory, write_inventory, read_locations, read_publications and write_publications.
//
// Saving uses `productSet` (API 2026-10), which takes the whole product at once. Its list
// fields are synced: variants, collections and images not sent are removed. So the editor
// always sends everything the product has, including existing variant and image ids.
// Not yet checked against a live store: the `files: [{ id }]` form for keeping existing
// images and `variantsCount`. Test both on the first real save.
import { DETAILS_KEY, DETAILS_NAMESPACE, detailsOf, isColourOption, photoKey, type StoredDetails } from '@/lib/products/details';
import type { ShopifyAdminClient } from './client';
import { textToHtml } from '@/lib/content/collections';
import { STALE_STOCK, type InventoryItem, type StockChange, type StockRow } from '@/lib/content/inventory';
import type { AdminProductDetail, AdminProductSummary, ProductInput, ProductStatus, ProductVariantRow } from '@/lib/content/products';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type UserError = { field?: string[] | null; message: string };

const DEFAULT_OPTION = { name: 'Title', value: 'Default Title' };

/** The metafield's definition (which lets the website read it) is made once. */
let detailsReadable = false;

const firstError = (errors: UserError[] | undefined) => (errors?.length ? errors.map((e) => e.message).join(' ') : null);

export class ShopifyProductsAdmin {
  private locationId: string | null = null;

  constructor(private client: ShopifyAdminClient) {}

  async list(term: string): Promise<AdminProductSummary[]> {
    const clean = term.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').trim().slice(0, 80);
    const data: Json = await this.client.request(
      `query AdminProductList($q: String) {
        products(first: 100, query: $q, sortKey: UPDATED_AT, reverse: true) {
          nodes {
            id title handle status vendor productType createdAt totalInventory
            featuredMedia { preview { image { url } } }
            variantsCount { count }
            priceRangeV2 { minVariantPrice { amount } maxVariantPrice { amount } }
            resourcePublicationsCount { count }
          }
        }
      }`,
      { q: clean ? `title:*${clean}*` : null },
    );
    return (data.products.nodes as Json[]).map((p) => ({
      id: p.id,
      title: p.title,
      handle: p.handle,
      status: p.status as ProductStatus,
      vendor: p.vendor ?? '',
      productType: p.productType ?? '',
      createdAt: p.createdAt,
      imageUrl: p.featuredMedia?.preview?.image?.url ?? null,
      totalInventory: p.totalInventory ?? 0,
      variantsCount: p.variantsCount?.count ?? 0,
      minPrice: p.priceRangeV2?.minVariantPrice?.amount ?? '0',
      maxPrice: p.priceRangeV2?.maxVariantPrice?.amount ?? '0',
      published: (p.resourcePublicationsCount?.count ?? 0) > 0,
    }));
  }

  /** The ids of the collections each product is in, asked for in small groups to stay within Shopify's limits. */
  async collectionsOf(ids: string[]): Promise<Record<string, string[]>> {
    const groups: string[][] = [];
    for (let i = 0; i < ids.length; i += 25) groups.push(ids.slice(i, i + 25));
    const pages = await Promise.all(
      groups.map((group) =>
        this.client.request(`query AdminProductCollections($ids: [ID!]!) { nodes(ids: $ids) { ... on Product { id collections(first: 20) { nodes { id } } } } }`, { ids: group }) as Promise<Json>,
      ),
    );
    return Object.fromEntries(
      pages.flatMap((d) => (d.nodes as (Json | null)[]).filter((n): n is Json => !!n?.id).map((n) => [n.id, ((n.collections?.nodes ?? []) as Json[]).map((c) => c.id as string)])),
    );
  }

  async get(id: string): Promise<AdminProductDetail | null> {
    const data: Json = await this.client.request(
      `query AdminProductDetail($id: ID!) {
        product(id: $id) {
          id title handle descriptionHtml status vendor productType tags updatedAt createdAt
          media(first: 50) { nodes { id ... on MediaImage { image { url altText } } } }
          options { name optionValues { name } }
          variants(first: 250) {
            nodes { id price compareAtPrice sku inventoryQuantity selectedOptions { name value } inventoryItem { id } }
          }
          collections(first: 250) { nodes { id } }
          detailsField: metafield(namespace: "${DETAILS_NAMESPACE}", key: "${DETAILS_KEY}") { value }
          resourcePublicationsCount { count }
        }
      }`,
      { id },
    );
    const p = data.product as Json | null;
    if (!p) return null;
    // Stock at the main location, the same number `save` sets. Shopify's own total counts every location.
    const atMain = new Map((await this.mainLocation()) ? ((await this.stock(id)) ?? []).map((r) => [r.inventoryItemId, r.available]) : []);
    const details = detailsOf(p);
    const rawOptions = (p.options ?? []) as Json[];
    const isDefault =
      rawOptions.length === 1 && rawOptions[0].name === DEFAULT_OPTION.name && rawOptions[0].optionValues?.[0]?.name === DEFAULT_OPTION.value;
    const options = isDefault ? [] : rawOptions.map((o) => ({ name: o.name as string, values: (o.optionValues ?? []).map((v: Json) => v.name as string) }));
    const variants: ProductVariantRow[] = (p.variants?.nodes ?? []).map((v: Json) => ({
      id: v.id,
      options: isDefault ? [] : options.map((o) => (v.selectedOptions as Json[]).find((s) => s.name === o.name)?.value ?? ''),
      price: String(v.price ?? '0'),
      compareAtPrice: v.compareAtPrice ? String(v.compareAtPrice) : '',
      sku: v.sku ?? '',
      stock: atMain.get(v.inventoryItem?.id) ?? v.inventoryQuantity ?? 0,
      inventoryItemId: v.inventoryItem?.id,
    }));
    return {
      id: p.id,
      title: p.title,
      handle: p.handle,
      description: p.descriptionHtml ?? '',
      status: p.status,
      vendor: p.vendor ?? '',
      productType: p.productType ?? '',
      tags: p.tags ?? [],
      images: (p.media?.nodes ?? [])
        .filter((m: Json) => m.image?.url)
        .map((m: Json) => ({ id: m.id, url: m.image.url, alt: m.image.altText ?? '', ...(details.photos[photoKey(m.id)] ? { colour: details.photos[photoKey(m.id)] } : {}) })),
      options,
      variants,
      collectionIds: (p.collections?.nodes ?? []).map((c: Json) => c.id),
      published: (p.resourcePublicationsCount?.count ?? 0) > 0,
      colours: details.colours,
      sizeChart: details.sizeChart,
      limited: details.limited,
      updatedAt: p.updatedAt,
      createdAt: p.createdAt,
    };
  }

  /** Creates (before = null) or updates a product. Returns its id. */
  async save(before: AdminProductDetail | null, input: ProductInput): Promise<{ id: string; warning?: string } | { error: string }> {
    const locationId = await this.mainLocation();
    const hasOptions = input.options.length > 0;
    const productOptions = hasOptions
      ? input.options.map((o, i) => ({ name: o.name, position: i + 1, values: o.values.map((name) => ({ name })) }))
      : [{ name: DEFAULT_OPTION.name, position: 1, values: [{ name: DEFAULT_OPTION.value }] }];

    const asFile = (img: ProductInput['images'][number]) => (img.id ? { id: img.id, alt: img.alt } : { originalSource: img.url, alt: img.alt, contentType: 'IMAGE' });
    // Each colour's first photo becomes its sizes' own photo, so bags and orders show the right colour.
    const colourAt = input.options.findIndex((o) => isColourOption(o.name));
    const photoOf = (row: ProductInput['variants'][number]) =>
      colourAt < 0 ? undefined : input.images.find((img) => img.colour?.toLowerCase() === row.options[colourAt]?.toLowerCase());

    const variants = input.variants.map((row) => ({
      ...(photoOf(row) ? { file: asFile(photoOf(row)!) } : {}),
      ...(row.id ? { id: row.id } : {}),
      optionValues: hasOptions
        ? row.options.map((name, i) => ({ optionName: input.options[i].name, name }))
        : [{ optionName: DEFAULT_OPTION.name, name: DEFAULT_OPTION.value }],
      price: row.price,
      compareAtPrice: row.compareAtPrice || null,
      sku: row.sku,
      // New variants get their starting stock here; existing ones are updated below.
      ...(!row.id ? { inventoryItem: { tracked: true }, ...(locationId ? { inventoryQuantities: [{ locationId, name: 'available', quantity: row.stock }] } : {}) } : {}),
    }));

    const productInput: Json = {
      title: input.title,
      status: input.status,
      vendor: input.vendor,
      productType: input.productType,
      tags: input.tags,
      productOptions,
      variants,
      files: input.images.map(asFile),
    };
    if (!before || input.descriptionChanged) productInput.descriptionHtml = textToHtml(input.description);
    // Collections are a synced list: only send them when they changed, so automatic (smart)
    // collection memberships are never touched by an unrelated edit.
    const sameCollections = before && [...before.collectionIds].sort().join() === [...input.collectionIds].sort().join();
    if (!sameCollections) productInput.collections = input.collectionIds;

    const data: Json = await this.client.request(
      `mutation ProductSave($input: ProductSetInput!, $identifier: ProductSetIdentifiers) {
        productSet(input: $input, identifier: $identifier, synchronous: true) {
          product { id media(first: 50) { nodes { id } } }
          userErrors { field message }
        }
      }`,
      { input: productInput, identifier: before ? { id: before.id } : null },
    );
    const error = firstError(data.productSet.userErrors);
    if (error || !data.productSet.product) return { error: error ?? 'Shopify did not save the product.' };
    const id = data.productSet.product.id as string;

    // From here the product exists, so a problem is a warning: an error would invite adding it twice.
    const warnings: string[] = [];
    // Stock changes on variants that already existed. Shopify refuses if a sale came in between.
    if (before && locationId) {
      const was = new Map(before.variants.map((v) => [v.id, v]));
      const quantities = input.variants
        .filter((row) => row.id && row.inventoryItemId && was.get(row.id)?.stock !== row.stock)
        .map((row) => ({ inventoryItemId: row.inventoryItemId, locationId, quantity: row.stock, changeFromQuantity: was.get(row.id)?.stock ?? null }));
      if (quantities.length) {
        const stockError = firstError(await this.sendQuantities(quantities));
        if (stockError) warnings.push(`the stock numbers weren’t updated: ${stockError}`);
      }
    }

    // New photos only get their id now, in the order they were sent.
    const mediaIds = ((data.productSet.product.media?.nodes ?? []) as Json[]).map((m) => m.id as string);
    const detailsError = await this.saveDetails(id, {
      colours: input.colours,
      photos: Object.fromEntries(input.images.flatMap((img, i) => {
        const mediaId = img.id ?? mediaIds[i];
        return img.colour && mediaId ? [[photoKey(mediaId), img.colour]] : [];
      })),
      ...(input.sizeChart !== undefined ? { sizeChart: input.sizeChart } : {}),
      limited: input.limited,
    });
    // A colour that lost its photo lets go of it, or shop cards and bags would keep showing the old one.
    if (before && colourAt >= 0) {
      const kept = new Set(input.images.map((img) => img.id));
      const loose = input.variants.flatMap((row) => {
        const old = before.images.find((img) => img.colour?.toLowerCase() === row.options[colourAt]?.toLowerCase());
        return row.id && old?.id && kept.has(old.id) && !photoOf(row) ? [{ variantId: row.id, mediaIds: [old.id] }] : [];
      });
      if (loose.length) {
        const freed: Json = await this.client.request(
          `mutation DetachColourPhoto($productId: ID!, $variantMedia: [ProductVariantDetachMediaInput!]!) {
            productVariantDetachMedia(productId: $productId, variantMedia: $variantMedia) { userErrors { field message } }
          }`,
          { productId: id, variantMedia: loose },
        );
        const photoError = firstError(freed.productVariantDetachMedia.userErrors);
        if (photoError) warnings.push(`a colour may still show its old photo: ${photoError}`);
      }
    }
    if (detailsError) warnings.push(`the colours, size chart and “Only … left” weren’t saved: ${detailsError}`);

    if (!before || before.published !== input.published) {
      const r = await this.setPublished(id, input.published);
      if ('error' in r) warnings.push(`showing or hiding it failed: ${r.error}`);
    }
    return warnings.length ? { id, warning: warnings.join(' Also, ') } : { id };
  }

  /** Colours, size chart and "Only … left", in one metafield the website is allowed to read. */
  private async saveDetails(ownerId: string, details: StoredDetails): Promise<string | null> {
    if (!detailsReadable) {
      const made: Json = await this.client.request(
        `mutation DetailsDefinition($definition: MetafieldDefinitionInput!) {
          metafieldDefinitionCreate(definition: $definition) { createdDefinition { id } userErrors { code message } }
        }`,
        { definition: { name: 'Nomadica product details', namespace: DETAILS_NAMESPACE, key: DETAILS_KEY, type: 'json', ownerType: 'PRODUCT', access: { storefront: 'PUBLIC_READ' } } },
      );
      const problems = (made.metafieldDefinitionCreate.userErrors as Json[]).filter((e) => e.code !== 'TAKEN');
      if (problems.length) return problems.map((e) => e.message).join(' ');
      detailsReadable = true;
    }
    // Set on its own: sent with the product, Shopify would delete the product's other metafields.
    const data: Json = await this.client.request(
      `mutation SaveDetails($metafields: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $metafields) { userErrors { field message } } }`,
      { metafields: [{ ownerId, namespace: DETAILS_NAMESPACE, key: DETAILS_KEY, type: 'json', value: JSON.stringify(details) }] },
    );
    return firstError(data.metafieldsSet.userErrors);
  }

  async setPublished(id: string, published: boolean): Promise<{ ok: true } | { error: string }> {
    const pubs: Json = await this.client.request(`query AdminPublications { publications(first: 25) { nodes { id } } }`);
    const input = (pubs.publications.nodes as Json[]).map((p) => ({ publicationId: p.id }));
    if (input.length === 0) return { error: 'The store has no sales channels to publish to.' };
    const field = published ? 'publishablePublish' : 'publishableUnpublish';
    const data: Json = await this.client.request(
      `mutation SetPublished($id: ID!, $input: [PublicationInput!]!) {
        ${field}(id: $id, input: $input) { userErrors { field message } }
      }`,
      { id, input },
    );
    const error = firstError(data[field].userErrors);
    return error ? { error } : { ok: true };
  }

  async remove(id: string): Promise<{ ok: true } | { error: string }> {
    const data: Json = await this.client.request(
      `mutation ProductDelete($input: ProductDeleteInput!) {
        productDelete(input: $input) { deletedProductId userErrors { field message } }
      }`,
      { input: { id } },
    );
    const error = firstError(data.productDelete.userErrors);
    return error ? { error } : { ok: true };
  }

  private async sendQuantities(quantities: Json[]): Promise<(UserError & { code?: string | null })[]> {
    const data: Json = await this.client.request(
      `mutation SetStock($input: InventorySetQuantitiesInput!, $key: String!) {
        inventorySetQuantities(input: $input) @idempotent(key: $key) { userErrors { code field message } }
      }`,
      { input: { name: 'available', reason: 'correction', quantities }, key: crypto.randomUUID() },
    );
    return data.inventorySetQuantities.userErrors ?? [];
  }

  // --- Inventory page ----------------------------------------------------------------------

  /** Every product with its total stock (up to 500, by name). `more` = the store has more than that. */
  async inventory(): Promise<{ items: InventoryItem[]; more: boolean }> {
    const items: InventoryItem[] = [];
    let after: string | null = null;
    for (let page = 0; page < 5; page++) {
      const data: Json = await this.patiently(
        // One variant is enough to know the "keep selling at zero" choice: Shopify sets it per
        // product in practice, and the size-by-size view shows each one exactly.
        `query AdminInventory($after: String) {
          products(first: 100, after: $after, sortKey: TITLE) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id title handle status tracksInventory totalInventory hasOutOfStockVariants
              featuredMedia { preview { image { url } } }
              variantsCount { count }
              variants(first: 1) { nodes { inventoryPolicy } }
              resourcePublicationsCount { count }
            }
          }
        }`,
        { after },
      );
      for (const p of data.products.nodes as Json[]) {
        if (p.status === 'ARCHIVED') continue;
        items.push({
          id: p.id,
          title: p.title,
          handle: p.handle,
          imageUrl: p.featuredMedia?.preview?.image?.url ?? null,
          status: p.status as ProductStatus,
          published: (p.resourcePublicationsCount?.count ?? 0) > 0,
          tracked: p.tracksInventory !== false,
          total: p.totalInventory ?? 0,
          variantsCount: p.variantsCount?.count ?? 0,
          someOut: !!p.hasOutOfStockVariants,
          sellsWhenOut: p.variants?.nodes?.[0]?.inventoryPolicy === 'CONTINUE',
        });
      }
      if (!data.products.pageInfo?.hasNextPage) return { items, more: false };
      after = data.products.pageInfo.endCursor;
    }
    return { items, more: true };
  }

  /** One product's stock, size by size, at the main location. Null when the product is gone. */
  async stock(productId: string): Promise<StockRow[] | null> {
    const locationId = await this.mainLocation();
    if (!locationId) throw new Error('The store has no location to keep stock at.');
    const data: Json = await this.client.request(
      `query AdminStock($id: ID!, $locationId: ID!) {
        product(id: $id) {
          variants(first: 100) {
            nodes {
              title sku inventoryPolicy
              inventoryItem {
                id tracked
                inventoryLevel(locationId: $locationId) { quantities(names: ["available"]) { quantity } }
              }
            }
          }
        }
      }`,
      { id: productId, locationId },
    );
    if (!data.product) return null;
    return (data.product.variants.nodes as Json[]).map((v) => ({
      inventoryItemId: v.inventoryItem.id,
      label: v.title === DEFAULT_OPTION.value ? '' : v.title,
      sku: v.sku ?? '',
      tracked: !!v.inventoryItem.tracked,
      sellsWhenOut: v.inventoryPolicy === 'CONTINUE',
      available: v.inventoryItem.inventoryLevel?.quantities?.[0]?.quantity ?? null,
    }));
  }

  /** Sets stock at the main location. Shopify refuses if a number is no longer the one we saw. */
  async setStock(changes: StockChange[]): Promise<{ ok: true } | { error: string }> {
    const locationId = await this.mainLocation();
    if (!locationId) return { error: 'The store has no location to keep stock at.' };
    const errors = await this.sendQuantities(
      changes.map((c) => ({ inventoryItemId: c.inventoryItemId, locationId, quantity: c.to, changeFromQuantity: c.from })),
    );
    if (errors.length === 0) return { ok: true };
    const stale = errors.some((e) => /STALE|CHANGE_FROM/i.test(e.code ?? '') || /changeFromQuantity|no longer matches/i.test(e.message));
    return { error: stale ? STALE_STOCK : firstError(errors)! };
  }

  /** Large stores can hit Shopify's per-second limit while paging: wait and try again. */
  private async patiently(query: string, variables: Record<string, unknown>): Promise<Json> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.client.request(query, variables);
      } catch (err) {
        if (attempt >= 3 || !(err instanceof Error) || !/throttled/i.test(err.message)) throw err;
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  }

  /** The location whose stock the admin edits: the first one that fulfils online orders. */
  private async mainLocation(): Promise<string | null> {
    if (this.locationId) return this.locationId;
    const data: Json = await this.client.request(`query AdminLocations { locations(first: 10) { nodes { id fulfillsOnlineOrders } } }`);
    const nodes = (data.locations?.nodes ?? []) as Json[];
    this.locationId = (nodes.find((l) => l.fulfillsOnlineOrders) ?? nodes[0])?.id ?? null;
    return this.locationId;
  }
}

// lib/shopify/collections-admin.ts
//
// Reads and writes Shopify collections for the content admin, through the Admin API
// (see lib/shopify/admin.ts, server only). Needs the scopes read_products, write_products,
// read_publications and write_publications.
//
// Note on API versions: Shopify 2026-10 marks `collectionCreate/collectionUpdate(input:)`,
// `ruleSet`, `collectionAddProductsV2` and `collectionRemoveProducts` as deprecated in favour of
// the new `collection:` + `sources` inputs. They still work in this version; move to `sources`
// before Shopify removes them.
import type { ShopifyAdminClient } from './client';
import {
  textToHtml,
  type AdminCollection,
  type AdminCollectionSummary,
  type AdminProduct,
  type CollectionInput,
} from '@/lib/content/collections';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type UserError = { field?: string[] | null; message: string };

const MAX_PRODUCTS = 250;

const PRODUCT_FIELDS = `id title status featuredMedia { preview { image { url } } }`;

const toProduct = (p: Json): AdminProduct => ({
  id: p.id,
  title: p.title,
  status: p.status ?? 'ACTIVE',
  imageUrl: p.featuredMedia?.preview?.image?.url ?? null,
});

function firstError(errors: UserError[] | undefined): string | null {
  return errors?.length ? errors.map((e) => e.message).join(' ') : null;
}

function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export class ShopifyCollectionsAdmin {
  constructor(private client: ShopifyAdminClient) {}

  async list(): Promise<AdminCollectionSummary[]> {
    const out: AdminCollectionSummary[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 10; page++) {
      const data: Json = await this.client.request(
        `query AdminCollections($cursor: String) {
          collections(first: 100, after: $cursor, sortKey: TITLE) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id handle title updatedAt
              image { url }
              productsCount { count }
              ruleSet { appliedDisjunctively }
              resourcePublicationsCount { count }
            }
          }
        }`,
        { cursor },
      );
      for (const c of data.collections.nodes as Json[]) {
        out.push({
          id: c.id,
          handle: c.handle,
          title: c.title,
          imageUrl: c.image?.url ?? null,
          productsCount: c.productsCount?.count ?? 0,
          published: (c.resourcePublicationsCount?.count ?? 0) > 0,
          kind: c.ruleSet ? 'smart' : 'manual',
          updatedAt: c.updatedAt,
        });
      }
      if (!data.collections.pageInfo.hasNextPage) break;
      cursor = data.collections.pageInfo.endCursor;
    }
    return out;
  }

  async get(id: string): Promise<AdminCollection | null> {
    const data: Json = await this.client.request(
      `query AdminCollection($id: ID!) {
        collection(id: $id) {
          id handle title descriptionHtml updatedAt
          image { url altText }
          productsCount { count }
          ruleSet { appliedDisjunctively rules { column relation condition } }
          resourcePublicationsCount { count }
          products(first: ${MAX_PRODUCTS}) { pageInfo { hasNextPage endCursor } nodes { ${PRODUCT_FIELDS} } }
        }
      }`,
      { id },
    );
    const c = data.collection as Json | null;
    if (!c) return null;
    const products: Json[] = [...(c.products?.nodes ?? [])];
    let page = c.products?.pageInfo as Json | undefined;
    for (let i = 0; !c.ruleSet && page?.hasNextPage && i < 5; i++) {
      const next: Json = await this.client.request(
        `query AdminCollectionProducts($id: ID!, $after: String) {
          collection(id: $id) { products(first: ${MAX_PRODUCTS}, after: $after) { pageInfo { hasNextPage endCursor } nodes { ${PRODUCT_FIELDS} } } }
        }`,
        { id, after: page.endCursor },
      );
      products.push(...((next.collection?.products?.nodes ?? []) as Json[]));
      page = next.collection?.products?.pageInfo;
    }
    const rules = (c.ruleSet?.rules ?? []) as Json[];
    const tagOnly = rules.every((r) => r.column === 'TAG' && r.relation === 'EQUALS');
    const count = c.productsCount?.count ?? 0;
    const kind = c.ruleSet ? 'smart' : 'manual';
    return {
      id: c.id,
      handle: c.handle,
      title: c.title,
      description: c.descriptionHtml ?? '',
      imageUrl: c.image?.url ?? null,
      imageAlt: c.image?.altText ?? '',
      productsCount: count,
      published: (c.resourcePublicationsCount?.count ?? 0) > 0,
      kind,
      updatedAt: c.updatedAt,
      products: kind === 'manual' ? products.map(toProduct) : [],
      tagRules: tagOnly ? rules.map((r) => ({ tag: String(r.condition) })) : [],
      matchAll: !c.ruleSet?.appliedDisjunctively,
      membershipEditableHere: kind === 'smart' ? tagOnly : !page?.hasNextPage,
    };
  }

  async searchProducts(term: string): Promise<AdminProduct[]> {
    // Keep only characters that can't change Shopify's search syntax.
    const clean = term.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').trim().slice(0, 80);
    const data: Json = await this.client.request(
      `query AdminProducts($q: String) {
        products(first: 25, query: $q, sortKey: TITLE) { nodes { ${PRODUCT_FIELDS} } }
      }`,
      { q: clean ? `title:*${clean}*` : null },
    );
    return (data.products.nodes as Json[]).map(toProduct);
  }

  async create(input: CollectionInput): Promise<{ id: string } | { error: string }> {
    const collectionInput: Json = {
      title: input.title,
      descriptionHtml: textToHtml(input.description),
      ...(input.imageUrl ? { image: { src: input.imageUrl, altText: input.imageAlt || input.title } } : {}),
      ...(input.kind === 'smart'
        ? { ruleSet: { appliedDisjunctively: !input.matchAll, rules: input.tagRules.map((r) => ({ column: 'TAG', relation: 'EQUALS', condition: r.tag })) } }
        : { products: input.productIds.slice(0, MAX_PRODUCTS) }),
    };
    const data: Json = await this.client.request(
      `mutation CollectionCreate($input: CollectionInput!) {
        collectionCreate(input: $input) { collection { id } userErrors { field message } }
      }`,
      { input: collectionInput },
    );
    const error = firstError(data.collectionCreate.userErrors);
    if (error || !data.collectionCreate.collection) return { error: error ?? 'Shopify did not create the collection.' };
    const id = data.collectionCreate.collection.id as string;

    if (input.kind === 'manual' && input.productIds.length > MAX_PRODUCTS) {
      for (const part of chunks(input.productIds.slice(MAX_PRODUCTS), MAX_PRODUCTS)) {
        const added = await this.addProducts(id, part);
        if (added) return { error: `The collection was created, but some products weren't added: ${added}` };
      }
    }
    if (input.published) {
      const published = await this.setPublished(id, true);
      if ('error' in published) return { error: `The collection was created but is not on the website yet: ${published.error}` };
    }
    return { id };
  }

  async update(before: AdminCollection, input: CollectionInput): Promise<{ ok: true } | { error: string }> {
    const collectionInput: Json = { id: before.id, title: input.title };
    if (input.descriptionChanged) collectionInput.descriptionHtml = textToHtml(input.description);
    // Only send the image when it changed: Shopify copies it again on every send.
    if (input.imageUrl && input.imageUrl !== before.imageUrl) {
      collectionInput.image = { src: input.imageUrl, altText: input.imageAlt || input.title };
    } else if (before.imageUrl && input.imageAlt !== before.imageAlt) {
      collectionInput.image = { src: before.imageUrl, altText: input.imageAlt || input.title };
    }
    if (before.kind === 'smart' && before.membershipEditableHere) {
      collectionInput.ruleSet = {
        appliedDisjunctively: !input.matchAll,
        rules: input.tagRules.map((r) => ({ column: 'TAG', relation: 'EQUALS', condition: r.tag })),
      };
    }
    const data: Json = await this.client.request(
      `mutation CollectionUpdate($input: CollectionInput!) {
        collectionUpdate(input: $input) { collection { id } userErrors { field message } }
      }`,
      { input: collectionInput },
    );
    const error = firstError(data.collectionUpdate.userErrors);
    if (error) return { error };

    if (before.kind === 'manual' && before.membershipEditableHere) {
      const had = new Set(before.products.map((p) => p.id));
      const wants = new Set(input.productIds);
      const toAdd = input.productIds.filter((p) => !had.has(p));
      const toRemove = [...had].filter((p) => !wants.has(p));
      for (const part of chunks(toAdd, MAX_PRODUCTS)) {
        const e = await this.addProducts(before.id, part);
        if (e) return { error: `Saved, but some products weren't added: ${e}` };
      }
      for (const part of chunks(toRemove, MAX_PRODUCTS)) {
        const e = await this.removeProducts(before.id, part);
        if (e) return { error: `Saved, but some products weren't removed: ${e}` };
      }
    }
    if (input.published !== before.published) {
      const r = await this.setPublished(before.id, input.published);
      if ('error' in r) return { error: `Saved, but showing or hiding it failed: ${r.error}` };
    }
    return { ok: true };
  }

  /** Shows (publishes to every sales channel) or hides (unpublishes from all) a collection. */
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
      `mutation CollectionDelete($input: CollectionDeleteInput!) {
        collectionDelete(input: $input) { deletedCollectionId userErrors { field message } }
      }`,
      { input: { id } },
    );
    const error = firstError(data.collectionDelete.userErrors);
    return error ? { error } : { ok: true };
  }

  private async addProducts(id: string, productIds: string[]): Promise<string | null> {
    const data: Json = await this.client.request(
      `mutation AddProducts($id: ID!, $productIds: [ID!]!) {
        collectionAddProductsV2(id: $id, productIds: $productIds) { userErrors { field message } }
      }`,
      { id, productIds },
    );
    return firstError(data.collectionAddProductsV2.userErrors);
  }

  private async removeProducts(id: string, productIds: string[]): Promise<string | null> {
    const data: Json = await this.client.request(
      `mutation RemoveProducts($id: ID!, $productIds: [ID!]!) {
        collectionRemoveProducts(id: $id, productIds: $productIds) { userErrors { field message } }
      }`,
      { id, productIds },
    );
    return firstError(data.collectionRemoveProducts.userErrors);
  }
}

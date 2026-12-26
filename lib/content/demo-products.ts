// lib/content/demo-products.ts
//
// Pretend Shopify products for local demo mode, kept in this dev server's memory. They start
// as the website's sample products (utils/mockData.ts), and the local website reads them
// back through lib/content/demo-catalog.ts, so an edit here shows on the site on the next
// page load. Nothing reaches Shopify.
import { MOCK_PRODUCTS, type MockProduct } from '@/utils/mockData';
import type { AdminProductDetail, AdminProductSummary, ProductInput } from './products';
import { STALE_STOCK, type InventoryItem, type StockChange, type StockRow } from './inventory';
import { demoCollectionIdsFor, setDemoCollectionsFor } from './demo-collections';

/** The admin id of a sample product ("1" → gid://shopify/Product/1). Fixed, so Edit links survive restarts. */
export const demoProductGid = (sampleId: string) => `gid://shopify/Product/${sampleId}`;

/** The sample data has colours only as codes; the dashboard shows names people know. */
const COLOUR_NAMES: Record<string, string> = { '#D4C5B0': 'Sand', '#4F6B5A': 'Olive', '#1E1E1E': 'Black', '#FFFFFF': 'White' };

export const colourName = (hex: string) => COLOUR_NAMES[hex.toUpperCase()] ?? hex;
/** Back to a code for the website's swatches; names typed in the dashboard pass through. */
export const colourCode = (name: string) =>
  Object.entries(COLOUR_NAMES).find(([, n]) => n.toLowerCase() === name.trim().toLowerCase())?.[0] ?? name.trim();

// Starts at the clock so ids never repeat after a code reload or clash with the samples' own ids.
let nextVariant = Date.now();
const variantGid = () => `gid://shopify/ProductVariant/${nextVariant++}`;
const inventoryGid = () => `gid://shopify/InventoryItem/${nextVariant++}`;

type DemoProduct = AdminProductDetail;

function fromSample(m: MockProduct): DemoProduct {
  const colours = [...new Set(m.colors.map((c) => c.toUpperCase()))].map(colourName);
  const combos: string[][] = colours.length ? m.sizes.flatMap((s) => colours.map((c) => [s, c])) : m.sizes.map((s) => [s]);
  return {
    id: demoProductGid(m.id),
    title: m.name,
    handle: m.handle,
    description: m.description,
    status: 'ACTIVE',
    vendor: 'Nomadica',
    productType: m.productType ?? m.category,
    tags: [m.category],
    images: m.images.map((url, k) => ({ id: `gid://shopify/MediaImage/${m.id}0${k}`, url, alt: m.name })),
    options: [{ name: 'Size', values: m.sizes }, ...(colours.length ? [{ name: 'Color', values: colours }] : [])],
    variants: combos.map((options, k) => ({
      id: `gid://shopify/ProductVariant/${m.id}00${k}`,
      options,
      price: m.price.toFixed(2),
      compareAtPrice: m.originalPrice ? m.originalPrice.toFixed(2) : '',
      sku: `NMD-${m.id}-${options.join('-').toUpperCase()}`,
      stock: 10,
      inventoryItemId: `gid://shopify/InventoryItem/${m.id}00${k}`,
    })),
    collectionIds: [],
    published: true,
    colours: [],
    limited: null,
    updatedAt: m.createdAt ?? new Date().toISOString(),
    createdAt: m.createdAt ?? new Date().toISOString(),
  };
}

/** What the sample data knows that the dashboard has no field for (badge, rating…). */
export interface DemoProductExtras {
  category: string;
  badge?: string;
  materials: string;
  rating: number;
  reviews: number;
}

export function demoProductExtras(id: string): DemoProductExtras | null {
  const m = MOCK_PRODUCTS.find((p) => demoProductGid(p.id) === id);
  return m ? { category: m.category, badge: m.badge, materials: m.materials, rating: m.rating, reviews: m.reviews } : null;
}

const seed = (): DemoProduct[] => MOCK_PRODUCTS.map(fromSample);

const g = globalThis as unknown as { __nomadicaDemoProductsV4?: DemoProduct[] };
export const demoProductStore = () => (g.__nomadicaDemoProductsV4 ??= seed());

/** Back to the sample products (tests). */
export function resetDemoProducts(): void {
  g.__nomadicaDemoProductsV4 = seed();
}

export function demoProductSummary(p: DemoProduct): AdminProductSummary {
  const prices = p.variants.map((v) => Number(v.price));
  return {
    id: p.id,
    title: p.title,
    handle: p.handle,
    status: p.status,
    vendor: p.vendor,
    productType: p.productType,
    createdAt: p.createdAt,
    imageUrl: p.images[0]?.url ?? null,
    totalInventory: p.variants.reduce((n, v) => n + v.stock, 0),
    variantsCount: p.variants.length,
    minPrice: String(prices.length ? Math.min(...prices) : 0),
    maxPrice: String(prices.length ? Math.max(...prices) : 0),
    published: p.published,
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'product';

export const demoProducts = {
  mode: 'demo' as const,
  async list(term: string) {
    const t = term.trim().toLowerCase();
    return demoProductStore()
      .filter((p) => !t || p.title.toLowerCase().includes(t))
      .map(demoProductSummary);
  },
  async get(id: string) {
    const p = demoProductStore().find((x) => x.id === id);
    return p ? { ...structuredClone(p), collectionIds: demoCollectionIdsFor(id) } : null;
  },
  async save(before: AdminProductDetail | null, input: ProductInput): Promise<{ id: string } | { error: string }> {
    const store = demoProductStore();
    const id = before?.id ?? `gid://shopify/Product/${9100 + store.length + Math.floor(Math.random() * 1000)}`;
    let handle = before?.handle ?? slug(input.title);
    if (!before && store.some((p) => p.handle === handle)) handle = `${handle}-${id.split('/').pop()}`;
    const product: DemoProduct = {
      id,
      title: input.title,
      handle,
      description: input.descriptionChanged || !before ? input.description : before.description,
      status: input.status,
      vendor: input.vendor,
      productType: input.productType,
      tags: input.tags,
      images: input.images.map((img, i) => ({ ...img, id: img.id ?? `gid://shopify/MediaImage/${Date.now()}${i}` })),
      options: input.options,
      variants: input.variants.map((v) => ({ ...v, id: v.id ?? variantGid(), inventoryItemId: v.inventoryItemId ?? inventoryGid() })),
      collectionIds: input.collectionIds,
      published: input.published,
      colours: input.colours,
      sizeChart: input.sizeChart,
      limited: input.limited,
      updatedAt: new Date().toISOString(),
      createdAt: before?.createdAt ?? new Date().toISOString(),
    };
    const i = store.findIndex((x) => x.id === id);
    if (i >= 0) store[i] = product;
    else store.unshift(product);
    setDemoCollectionsFor(id, input.collectionIds);
    return { id };
  },
  async setPublished(id: string, published: boolean): Promise<{ ok: true } | { error: string }> {
    const p = demoProductStore().find((x) => x.id === id);
    if (!p) return { error: 'This product no longer exists.' };
    p.published = published;
    p.updatedAt = new Date().toISOString();
    return { ok: true };
  },
  async remove(id: string): Promise<{ ok: true } | { error: string }> {
    g.__nomadicaDemoProductsV4 = demoProductStore().filter((p) => p.id !== id);
    setDemoCollectionsFor(id, []);
    return { ok: true };
  },
  async collectionsOf(ids: string[]): Promise<Record<string, string[]>> {
    return Object.fromEntries(ids.map((id) => [id, demoCollectionIdsFor(id)]));
  },
  async inventory(): Promise<{ items: InventoryItem[]; more: boolean }> {
    const items = demoProductStore()
      .filter((p) => p.status !== 'ARCHIVED')
      .map((p) => ({
        id: p.id,
        title: p.title,
        handle: p.handle,
        imageUrl: p.images[0]?.url ?? null,
        status: p.status,
        published: p.published,
        tracked: true,
        total: p.variants.reduce((n, v) => n + v.stock, 0),
        variantsCount: p.variants.length,
        someOut: p.variants.some((v) => v.stock <= 0),
        sellsWhenOut: false,
      }))
      .sort((a, b) => a.title.localeCompare(b.title));
    return { items, more: false };
  },
  async stock(id: string): Promise<StockRow[] | null> {
    const p = demoProductStore().find((x) => x.id === id);
    if (!p) return null;
    return p.variants.map((v) => ({
      inventoryItemId: v.inventoryItemId ?? '',
      label: v.options.join(' / '),
      sku: v.sku,
      tracked: true,
      sellsWhenOut: false,
      available: v.stock,
    }));
  },
  async setStock(changes: StockChange[]): Promise<{ ok: true } | { error: string }> {
    const rows = demoProductStore().flatMap((p) => p.variants);
    const pairs = changes.map((c) => ({ c, row: rows.find((v) => v.inventoryItemId === c.inventoryItemId) }));
    if (pairs.some(({ row }) => !row)) return { error: 'This product no longer exists.' };
    // All or nothing, like Shopify.
    if (pairs.some(({ c, row }) => row!.stock !== c.from)) return { error: STALE_STOCK };
    for (const { c, row } of pairs) row!.stock = c.to;
    return { ok: true };
  },
};

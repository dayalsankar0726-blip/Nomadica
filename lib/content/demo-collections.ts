// lib/content/demo-collections.ts
//
// A pretend Shopify store for local demo mode: the website's five sample collections
// (utils/mockData.ts MOCK_COLLECTIONS, same names and handles) kept in this dev server's
// memory. The local website reads them through lib/content/demo-catalog.ts. Same behaviour
// as the real backend, but nothing reaches Shopify.
import { MOCK_COLLECTIONS } from '@/utils/mockData';
import type { CollectionsBackend } from './collections-backend';
import type { AdminCollection, AdminProduct, CollectionInput } from './collections';
import { demoProductGid, demoProductStore } from './demo-products';

const gid = (type: 'Collection' | 'Product', n: number) => `gid://shopify/${type}/${n}`;

/** The demo products (lib/content/demo-products.ts) as the collection pages show them. */
const products = (): AdminProduct[] =>
  demoProductStore().map((p) => ({ id: p.id, title: p.title, imageUrl: p.images[0]?.url ?? null, status: p.status }));

type DemoCollection = AdminCollection & { productIds: string[] };

/** Sample collection "c3" → gid://shopify/Collection/103: fixed, so Edit links survive restarts. */
export const demoCollectionGid = (sampleId: string) => gid('Collection', 100 + Number(sampleId.replace(/\D/g, '') || 0));

function seed(): DemoCollection[] {
  return MOCK_COLLECTIONS.map((c) => {
    const productIds = (c.productIds ?? []).map(demoProductGid);
    return {
      id: demoCollectionGid(c.id),
      handle: c.handle,
      title: c.title,
      description: c.description,
      imageUrl: c.image,
      imageAlt: c.title,
      productsCount: productIds.length,
      published: true,
      kind: 'manual',
      updatedAt: new Date().toISOString(),
      products: [],
      productIds,
      tagRules: [],
      matchAll: true,
      membershipEditableHere: true,
    };
  });
}

const g = globalThis as unknown as { __nomadicaDemoCollectionsV2?: DemoCollection[] };
const store = () => (g.__nomadicaDemoCollectionsV2 ??= seed());

/** Back to the sample collections (tests). */
export function resetDemoCollections(): void {
  g.__nomadicaDemoCollectionsV2 = seed();
}

/** Manual demo collections that contain a product (for the product editor). */
export function demoCollectionIdsFor(productId: string): string[] {
  return store().filter((c) => c.kind === 'manual' && c.productIds.includes(productId)).map((c) => c.id);
}

/** Puts a product into exactly these manual demo collections. */
export function setDemoCollectionsFor(productId: string, collectionIds: string[]): void {
  for (const c of store()) {
    if (c.kind !== 'manual') continue;
    const has = c.productIds.includes(productId);
    const wants = collectionIds.includes(c.id);
    if (wants && !has) c.productIds.push(productId);
    if (!wants && has) c.productIds = c.productIds.filter((p) => p !== productId);
  }
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'collection';

/** Smart demo collections match products tagged with (or titled with) the tag word. */
function members(c: DemoCollection): string[] {
  if (c.kind === 'manual') return c.productIds;
  const tags = c.tagRules.map((r) => r.tag.toLowerCase());
  return demoProductStore()
    .filter((p) => {
      const productTags = p.tags.map((t) => t.toLowerCase());
      const hits = tags.map((t) => productTags.includes(t) || p.title.toLowerCase().includes(t));
      return c.matchAll ? hits.every(Boolean) : hits.some(Boolean);
    })
    .map((p) => p.id);
}

/** Every demo collection with the ids of the products in it, for the local website. */
export function demoCollectionEntries() {
  return store().map((c) => ({
    id: c.id,
    handle: c.handle,
    title: c.title,
    description: c.description,
    imageUrl: c.imageUrl,
    imageAlt: c.imageAlt,
    published: c.published,
    productIds: [...members(c)],
  }));
}

const view = (c: DemoCollection): AdminCollection => {
  const ids = members(c);
  const { productIds: _omit, ...rest } = c; // eslint-disable-line @typescript-eslint/no-unused-vars
  return {
    ...structuredClone(rest),
    productsCount: ids.length,
    products: c.kind === 'manual' ? ids.map((id) => products().find((p) => p.id === id)).filter((p): p is AdminProduct => !!p) : [],
  };
};

export const demoCollections: CollectionsBackend = {
  mode: 'demo',
  async list() {
    return store()
      .map(view)
      .map(({ id, handle, title, imageUrl, productsCount, published, kind, updatedAt }) => ({ id, handle, title, imageUrl, productsCount, published, kind, updatedAt }))
      .sort((a, b) => a.title.localeCompare(b.title));
  },
  async get(id) {
    const c = store().find((x) => x.id === id);
    return c ? view(c) : null;
  },
  async searchProducts(term) {
    const t = term.trim().toLowerCase();
    return products().filter((p) => !t || p.title.toLowerCase().includes(t)).slice(0, 25);
  },
  async create(input: CollectionInput) {
    const list = store();
    const n = 100 + list.length + 1 + Math.floor(Math.random() * 1000);
    let handle = slug(input.title);
    if (list.some((c) => c.handle === handle)) handle = `${handle}-${n}`;
    list.push({
      id: gid('Collection', n),
      handle,
      title: input.title,
      description: input.description,
      imageUrl: input.imageUrl || null,
      imageAlt: input.imageAlt,
      productsCount: 0,
      published: input.published,
      kind: input.kind,
      updatedAt: new Date().toISOString(),
      products: [],
      productIds: input.kind === 'manual' ? input.productIds : [],
      tagRules: input.kind === 'smart' ? input.tagRules : [],
      matchAll: input.matchAll,
      membershipEditableHere: true,
    });
    return { id: gid('Collection', n) };
  },
  async update(before, input) {
    const c = store().find((x) => x.id === before.id);
    if (!c) return { error: 'This collection no longer exists.' };
    c.title = input.title;
    if (input.descriptionChanged) c.description = input.description;
    if (input.imageUrl) c.imageUrl = input.imageUrl;
    c.imageAlt = input.imageAlt;
    c.published = input.published;
    if (c.kind === 'manual') c.productIds = input.productIds;
    else c.tagRules = input.tagRules;
    c.matchAll = input.matchAll;
    c.updatedAt = new Date().toISOString();
    return { ok: true };
  },
  async setPublished(id, published) {
    const c = store().find((x) => x.id === id);
    if (!c) return { error: 'This collection no longer exists.' };
    c.published = published;
    return { ok: true };
  },
  async remove(id) {
    g.__nomadicaDemoCollectionsV2 = store().filter((c) => c.id !== id);
    return { ok: true };
  },
};

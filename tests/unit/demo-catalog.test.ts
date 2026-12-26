import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_COLLECTIONS, MOCK_PRODUCTS } from '@/utils/mockData';
import { MOCK_ARTICLES, getArticleByHandle, getBlogArticles } from '@/lib/shopify/journal';
import { fetchProductPage, getCollectionByHandle, getProductByHandle } from '@/lib/shopify/products';
import { demoProducts, demoProductGid, resetDemoProducts } from '@/lib/content/demo-products';
import { demoCollections, resetDemoCollections } from '@/lib/content/demo-collections';
import { demoArticles, resetDemoArticles } from '@/lib/content/demo-articles';
import { demoStore, resetDemoStore } from '@/lib/content/demo';
import { demoCatalogActive, sampleProductNodes } from '@/lib/content/demo-catalog';
import { getPageSections, getTravelVideos } from '@/lib/content/read';
import type { AdminProductDetail, ProductInput } from '@/lib/content/products';

const titles = async (req: Parameters<typeof fetchProductPage>[0] = { first: 100 }) =>
  (await fetchProductPage(req)).products.edges.map((e) => e.node.title);

/** What the product editor would send to save `p` unchanged, plus `patch`. */
const inputFor = (p: AdminProductDetail, patch: Partial<ProductInput> = {}): ProductInput => ({
  title: p.title,
  description: p.description,
  descriptionChanged: false,
  status: p.status,
  vendor: p.vendor,
  productType: p.productType,
  tags: p.tags,
  images: p.images,
  options: p.options,
  variants: p.variants,
  collectionIds: p.collectionIds,
  published: p.published,
  ...patch,
} as ProductInput);

beforeEach(() => {
  // A developer's computer without any keys.
  vi.stubEnv('SHOPIFY_APP_URL', '');
  vi.stubEnv('NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN', '');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
  resetDemoProducts();
  resetDemoCollections();
  resetDemoArticles();
  resetDemoStore();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('one shared demo shop (dashboard ↔ local website)', () => {
  it('starts as the website sample catalogue', async () => {
    expect(demoCatalogActive()).toBe(true);
    expect((await titles()).sort()).toEqual(MOCK_PRODUCTS.map((p) => p.name).sort());
    const dashboard = await demoCollections.list();
    expect(dashboard.map((c) => c.handle).sort()).toEqual(MOCK_COLLECTIONS.map((c) => c.handle).sort());
    expect(dashboard.map((c) => c.handle)).toContain('adventure-and-trekking-collections');
    expect((await demoArticles.list()).map((a) => a.handle)).toEqual(expect.arrayContaining(MOCK_ARTICLES.map((a) => a.handle)));
    // Same ids the old samples had, so saved carts and wishlists keep working.
    expect(sampleProductNodes().map((p) => p.id).sort()).toEqual(MOCK_PRODUCTS.map((p) => p.id).sort());
  });

  it('hides a product unpublished in the dashboard and shows an edited title', async () => {
    const id = demoProductGid('1');
    await demoProducts.setPublished(id, false);
    expect(await titles()).not.toContain('Nomad Linen Shirt');
    expect(await getProductByHandle('nomad-linen-shirt')).toBeNull();

    await demoProducts.setPublished(id, true);
    const before = (await demoProducts.get(id))!;
    await demoProducts.save(before, inputFor(before, { title: 'Nomad Linen Shirt II' }));
    expect(await titles()).toContain('Nomad Linen Shirt II');
    expect((await getProductByHandle('nomad-linen-shirt'))?.title).toBe('Nomad Linen Shirt II');
  });

  it('keeps drafts off the website and follows price changes', async () => {
    const id = demoProductGid('2');
    const before = (await demoProducts.get(id))!;
    await demoProducts.save(before, inputFor(before, { status: 'DRAFT' }));
    expect(await titles()).not.toContain('Desert Trek Trousers');

    const draft = (await demoProducts.get(id))!;
    await demoProducts.save(draft, inputFor(draft, { status: 'ACTIVE', variants: draft.variants.map((v) => ({ ...v, price: '999.00' })) }));
    const node = await getProductByHandle('desert-trek-trousers');
    expect(node?.price).toBe(999);
    expect(node?.variants.edges[0].node.price.amount).toBe('999.00');
  });

  it('follows collection membership and visibility', async () => {
    const collection = (await demoCollections.list()).find((c) => c.handle === 'travel-quotes')!;
    const before = (await demoProducts.get(demoProductGid('1')))!;
    await demoProducts.save(before, inputFor(before, { collectionIds: [...before.collectionIds, collection.id] }));
    expect(await titles({ first: 50, collection: 'travel-quotes' })).toContain('Nomad Linen Shirt');

    await demoCollections.setPublished(collection.id, false);
    expect(await getCollectionByHandle('travel-quotes')).toBeNull();
  });

  it('shows the dashboard Journal: hidden articles disappear, edits appear', async () => {
    const list = await demoArticles.list();
    const kyoto = list.find((a) => a.handle === 'wanderlust-in-kyoto')!;
    expect((await getBlogArticles(20)).articles.map((a) => a.handle)).toContain('wanderlust-in-kyoto');
    // The sample draft stays hidden.
    expect((await getBlogArticles(20)).articles.map((a) => a.handle)).not.toContain('packing-light-for-the-monsoon');

    await demoArticles.setPublished(kyoto.id, false);
    expect((await getBlogArticles(20)).articles.map((a) => a.handle)).not.toContain('wanderlust-in-kyoto');
    expect(await getArticleByHandle('wanderlust-in-kyoto')).toBeNull();
  });

  it('reads home sections and videos from the dashboard memory without Supabase', async () => {
    const store = demoStore();
    const first = store.sections[0];
    first.is_active = false;
    const ids = (await getPageSections('home')).map((s) => s.id);
    expect(ids).not.toContain(first.id);
    expect(ids.length).toBe(store.sections.length - 1);

    store.videos.forEach((v, i) => (v.is_active = i === 0));
    expect((await getTravelVideos())?.map((v) => v.title)).toEqual([store.videos[0].title]);
  });

  it('uses the fixed samples in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    await demoProducts.setPublished(demoProductGid('1'), false);
    expect(demoCatalogActive()).toBe(false);
    expect(sampleProductNodes().map((p) => p.title)).toContain('Nomad Linen Shirt');
  });
});

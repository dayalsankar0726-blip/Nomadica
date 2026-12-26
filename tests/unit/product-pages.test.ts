import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SITE_SETTINGS } from '@/lib/settings/site-settings';
import { changeSiteSettings } from '@/lib/settings/server';
import { demoCollections, resetDemoCollections } from '@/lib/content/demo-collections';
import { demoProducts } from '@/lib/content/demo-products';
import { demoStore, seedDemoSections } from '@/lib/content/demo';
import { productPlacements } from '@/lib/content/placements';
import { fetchProductPage, fetchProductsByIds, getProductByHandle } from '@/lib/shopify/products';
import { LAYOUT_SPOTS, NEW_SECTION_DATA, checkSection, parseSectionData, spotsFor } from '@/lib/content/sections';
import { withoutShopLists } from '@/lib/content/shop-lists';

let demo = true;
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (n: string) => (demo && n === 'nomadica_admin_demo' ? { value: '1' } : undefined), set: () => {} }) }));
vi.mock('next/cache', () => ({ updateTag: () => {} }));
const { saveShopSelection } = await import('@/app/admin/shop-list-actions');
const { saveSection, setSectionActive, createSection } = await import('@/app/admin/actions');
const { GET: listCollections } = await import('@/app/api/collections/route');

type Page = Awaited<ReturnType<typeof fetchProductPage>>;
const titles = (p: Page) => p.products.edges.map((e) => e.node.title as string).sort();
const live = async () => (await demoProducts.inventory()).items.filter((p) => p.status === 'ACTIVE' && p.published);

beforeEach(async () => {
  for (const k of ['SHOPIFY_APP_URL', 'SHOPIFY_ADMIN_SHOP', 'SHOPIFY_ADMIN_ACCESS_TOKEN', 'SHOPIFY_CLIENT_ID', 'SHOPIFY_CLIENT_SECRET', 'NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']) vi.stubEnv(k, '');
  vi.stubEnv('NODE_ENV', 'development');
  demo = true;
  resetDemoCollections();
  demoStore().sections = seedDemoSections();
  await changeSiteSettings(() => DEFAULT_SITE_SETTINGS);
});

describe('choosing products for the shop pages', () => {
  it('Shop All shows everything until the first save, then only the chosen products', async () => {
    const all = await live();
    expect(titles(await fetchProductPage({ first: 100 }))).toHaveLength(all.length);
    const chosen = all.slice(0, 2);
    expect(await saveShopSelection('shop-all', chosen.map((p) => p.id))).toEqual({ ok: true });
    expect(titles(await fetchProductPage({ first: 100 }))).toEqual(chosen.map((p) => p.title).sort());
    // A second save changes the same selection rather than making another one.
    expect(await saveShopSelection('shop-all', [all[2].id])).toEqual({ ok: true });
    expect(titles(await fetchProductPage({ first: 100 }))).toEqual([all[2].title]);
    expect((await demoCollections.list()).filter((c) => c.handle.startsWith('shop-all'))).toHaveLength(1);
  });

  it('New Arrivals and Best Sellers stay empty until products are chosen', async () => {
    const [one] = await live();
    for (const [slug, list] of [['new-arrivals', 'new'], ['best-sellers', 'best']] as const) {
      expect(titles(await fetchProductPage({ first: 24, list, chosenOnly: true }))).toEqual([]);
      // Older home sections that fill themselves keep working.
      expect(titles(await fetchProductPage({ first: 24, list })).length).toBeGreaterThan(0);
      expect(await saveShopSelection(slug, [one.id])).toEqual({ ok: true });
      expect(titles(await fetchProductPage({ first: 24, list, chosenOnly: true }))).toEqual([one.title]);
    }
  });

  it('never lists the shop pages as collections', async () => {
    const [one] = await live();
    await saveShopSelection('shop-all', [one.id]);
    const body = await (await listCollections()).json();
    expect(body.collections.edges.map((e: { node: { handle: string } }) => e.node.handle)).not.toContain('shop-all');
    expect(withoutShopLists([{ handle: 'shop-all' }, { handle: 'beach-vibes' }])).toEqual([{ handle: 'beach-vibes' }]);
  });

  it('refuses signed-out people, unknown pages and odd ids', async () => {
    expect((await saveShopSelection('nope', [])).ok).toBe(false);
    expect((await saveShopSelection('shop-all', ['1 OR 1'])).ok).toBe(false);
    demo = false;
    expect((await saveShopSelection('shop-all', [])).ok).toBe(false);
  });
});

describe('products not selected on any page', () => {
  /** Takes every product out of every collection. */
  const emptyCollections = async () => {
    for (const c of await demoCollections.list()) await demoCollections.remove(c.id);
  };

  it('are hidden everywhere, and come back when chosen on Home', async () => {
    const [shown, hidden] = await live();
    await emptyCollections();
    expect(await getProductByHandle(hidden.handle)).not.toBeNull(); // nothing chosen yet
    await saveShopSelection('shop-all', [shown.id]);
    expect(await getProductByHandle(shown.handle)).not.toBeNull();
    expect(await getProductByHandle(hidden.handle)).toBeNull();
    expect(titles(await fetchProductPage({ first: 24, query: hidden.title }))).not.toContain(hidden.title);
    expect(titles(await fetchProductsByIds([hidden.id]))).toEqual([]);
    expect(await productPlacements(demoProducts, [shown.id, hidden.id])).toEqual({ [shown.id]: ['Shop All'], [hidden.id]: [] });

    demoStore().sections.push({ id: crypto.randomUUID(), type: 'product_row', position: 999, is_active: true, updated_at: '', data: { title: '', source: 'picked', productIds: [hidden.id], layout: 'grid', background: 'white' } });
    expect(await getProductByHandle(hidden.handle)).not.toBeNull();
    expect(titles(await fetchProductsByIds([hidden.id]))).toEqual([hidden.title]);
    expect((await productPlacements(demoProducts, [hidden.id]))![hidden.id]).toEqual(['Home']);
  });
});

describe('home product sections', () => {
  const id = (n: number) => `gid://shopify/Product/${n}`;
  const row = (n: number, spots = 6) => ({ ...NEW_SECTION_DATA.product_row, layout: 'bento', spots, productIds: Array.from({ length: n }, (_, i) => id(i + 1)) });

  it('go on the website only when every spot is filled', () => {
    expect(checkSection('product_row', row(4), true)).toEqual({ ok: false, error: 'Select 2 more products: this section needs exactly 6.' });
    expect(checkSection('product_row', row(7), true)).toEqual({ ok: false, error: 'Remove 1 product: this section needs exactly 6.' });
    expect(checkSection('product_row', row(6), true).ok).toBe(true);
    expect(checkSection('product_row', row(0), false).ok).toBe(true);
    // Saved before spots existed: still shown as before.
    expect(parseSectionData('product_row', { ...row(7), spots: undefined }).ok).toBe(true);
  });
  it('offers sizes each layout can show', () => {
    expect(spotsFor('grid', 5)).toBe(8);
    expect(spotsFor('spotlight', 12)).toBe(5);
    for (const sizes of Object.values(LAYOUT_SPOTS)) expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
  });
  it('drafts can be unfinished, but never the wrong shape or shown', async () => {
    const made = await createSection('product_row');
    if (!made.ok || !made.id) throw new Error('not made');
    expect((await saveSection(made.id, row(2), false)).ok).toBe(true);
    expect((await setSectionActive(made.id, true)).ok).toBe(false);
    expect((await saveSection(made.id, row(2), true)).ok).toBe(false);
    expect((await saveSection(made.id, row(6), true)).ok).toBe(true);
    expect(checkSection('hero_slider', NEW_SECTION_DATA.hero_slider, false).ok).toBe(true);
    expect(checkSection('hero_slider', { slides: 'x' }, false).ok).toBe(false);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STALE_STOCK, STOCK_CHANGES, stockLocked, stockState } from '@/lib/content/inventory';
import { demoProducts, resetDemoProducts } from '@/lib/content/demo-products';
import { demoCollections } from '@/lib/content/demo-collections';
import { isSoldOut } from '@/lib/products/stock';
import { changeSiteSettings, getSiteSettings } from '@/lib/settings/server';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings } from '@/lib/settings/site-settings';
import { fetchProductPage, fetchProductsByIds, getCollectionByHandle, getProductByHandle } from '@/lib/shopify/products';
import { ShopifyProductsAdmin } from '@/lib/shopify/products-admin';
import type { ShopifyAdminClient } from '@/lib/shopify/client';
import { groupProducts } from '@/utils/productGroup';

vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));

const setSoldOut = (soldOut: 'label' | 'hide') => changeSiteSettings((s) => ({ ...s, stock: { soldOut } }));
const titles = async (req = {}) => (await fetchProductPage({ first: 100, ...req })).products.edges.map((e) => e.node.title);

async function sellOut(id: string) {
  const rows = (await demoProducts.stock(id))!;
  expect(await demoProducts.setStock(rows.map((r) => ({ inventoryItemId: r.inventoryItemId, from: r.available!, to: 0 })))).toEqual({ ok: true });
}

beforeEach(async () => {
  for (const k of ['SHOPIFY_APP_URL', 'SHOPIFY_ADMIN_SHOP', 'SHOPIFY_ADMIN_ACCESS_TOKEN', 'SHOPIFY_CLIENT_ID', 'SHOPIFY_CLIENT_SECRET', 'NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN']) vi.stubEnv(k, '');
  resetDemoProducts();
  await changeSiteSettings(() => DEFAULT_SITE_SETTINGS);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('stock rules', () => {
  const item = { tracked: true, total: 20, someOut: false, sellsWhenOut: false };
  it('names each state', () => {
    expect(stockState(item)).toBe('in');
    expect(stockState({ ...item, total: 5 })).toBe('low');
    expect(stockState({ ...item, someOut: true })).toBe('some');
    expect(stockState({ ...item, total: 0, someOut: true })).toBe('out');
    expect(stockState({ ...item, total: -2, someOut: true })).toBe('out');
  });
  it('never calls made-to-order products out of stock', () => {
    expect(stockState({ ...item, tracked: false, total: 0 })).toBe('always');
    expect(stockState({ ...item, total: 0, sellsWhenOut: true })).toBe('always');
  });
  it('locks sizes that are not counted here', () => {
    expect(stockLocked({ tracked: false, available: 0 })).toBeTruthy();
    expect(stockLocked({ tracked: true, available: null })).toBeTruthy();
    expect(stockLocked({ tracked: true, available: 0 })).toBeNull();
  });
  it('refuses bad numbers but accepts an oversold starting number', () => {
    const row = { inventoryItemId: 'gid://shopify/InventoryItem/1', from: 1, to: 1 };
    expect(STOCK_CHANGES.safeParse([{ ...row, from: -3 }]).success).toBe(true);
    for (const to of [-1, 1.5, NaN]) expect(STOCK_CHANGES.safeParse([{ ...row, to }]).success).toBe(false);
    expect(STOCK_CHANGES.safeParse([]).success).toBe(false);
  });
});

describe('sold-out products', () => {
  const v = (available: boolean) => ({ node: { available } });
  it('needs every size to be gone, and trusts Shopify’s own answer first', () => {
    expect(isSoldOut({ variants: { edges: [v(false), v(false)] } })).toBe(true);
    expect(isSoldOut({ variants: { edges: [v(false), v(true)] } })).toBe(false);
    expect(isSoldOut({ availableForSale: true, variants: { edges: [v(false)] } })).toBe(false);
    expect(isSoldOut({ variants: { edges: [] } })).toBe(false);
  });
  it('marks a grouped card only when every colour is sold out', () => {
    const p = (id: string, name: string, ok: boolean) => ({ id, name, price: 1, productTypeConfiguration: { id: 'gid://shopify/Metaobject/1' }, variants: { edges: [v(ok)] } });
    const [some] = groupProducts([p('1', 'Black Tee', false), p('2', 'White Tee', true)]);
    expect(some.soldOut).toBe(false);
    expect(some.colorVariants.map((c) => c.soldOut)).toEqual([true, false]);
    expect(groupProducts([p('1', 'Black Tee', false), p('2', 'White Tee', false)])[0].soldOut).toBe(true);
  });

  it('stays listed with the label choice, and leaves every list with the hide choice', async () => {
    const [first] = (await demoProducts.inventory()).items;
    const collection = (await demoCollections.list())[0];
    await sellOut(first.id);
    expect(await titles()).toContain(first.title);

    await setSoldOut('hide');
    expect((await getSiteSettings()).stock.soldOut).toBe('hide');
    expect(await titles()).not.toContain(first.title);
    expect(await titles({ list: 'new' })).not.toContain(first.title);
    expect(await titles({ query: first.title })).not.toContain(first.title);
    expect((await fetchProductsByIds([first.id])).products.edges).toEqual([]);
    const shown = await getCollectionByHandle(collection.handle);
    expect((shown?.products.edges ?? []).some((e: { node: { title: string } }) => e.node.title === first.title)).toBe(false);
    // Its own page still opens.
    expect((await getProductByHandle(first.handle))?.title).toBe(first.title);
  });

  it('asks Shopify for available products only when hiding', async () => {
    const calls: { variables: Record<string, unknown> }[] = [];
    vi.stubEnv('SHOPIFY_APP_URL', 'nomadica-test.myshopify.com');
    vi.stubEnv('NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN', 'public');
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)));
      return Response.json({ data: { products: { edges: [], pageInfo: {} }, collectionByHandle: { title: 'T', handle: 't', products: { edges: [] } } } });
    });
    await fetchProductPage({ first: 5, query: 'tee*' });
    await setSoldOut('hide');
    await fetchProductPage({ first: 5, query: 'tee*' });
    await fetchProductPage({ first: 5, collection: 't' });
    expect(calls.map((c) => c.variables.query)).toEqual(['tee*', '(tee*) AND available_for_sale:true', undefined]);
    expect(calls[2].variables.filters).toEqual([{ available: true }]);
  });

  it('defaults to the label for settings saved before this existed', () => {
    expect(mergeSiteSettings({ rules: {} }).stock.soldOut).toBe('label');
    expect(mergeSiteSettings({ stock: { soldOut: 'nonsense' } }).stock.soldOut).toBe('label');
  });
});

describe('saving stock', () => {
  it('refuses to overwrite a number that changed meanwhile, and saves nothing', async () => {
    const [p] = (await demoProducts.inventory()).items;
    const [a, b] = (await demoProducts.stock(p.id))!;
    const r = await demoProducts.setStock([
      { inventoryItemId: a.inventoryItemId, from: a.available!, to: 3 },
      { inventoryItemId: b.inventoryItemId, from: 999, to: 3 },
    ]);
    expect(r).toEqual({ error: STALE_STOCK });
    expect((await demoProducts.stock(p.id))![0].available).toBe(a.available);
  });

  it('sends Shopify the number the person saw', async () => {
    const sent: Record<string, unknown>[] = [];
    let errors: unknown[] = [];
    const client = {
      request: async (query: string, variables: Record<string, unknown>) => {
        if (query.includes('AdminLocations')) return { locations: { nodes: [{ id: 'loc', fulfillsOnlineOrders: true }] } };
        sent.push(variables);
        return { inventorySetQuantities: { userErrors: errors } };
      },
    } as unknown as ShopifyAdminClient;
    const admin = new ShopifyProductsAdmin(client);
    const change = [{ inventoryItemId: 'gid://shopify/InventoryItem/1', from: 4, to: 9 }];
    expect(await admin.setStock(change)).toEqual({ ok: true });
    expect(sent[0].input).toMatchObject({ name: 'available', quantities: [{ locationId: 'loc', quantity: 9, changeFromQuantity: 4 }] });
    errors = [{ code: 'CHANGE_FROM_QUANTITY_STALE', field: null, message: 'x' }];
    expect(await admin.setStock(change)).toEqual({ error: STALE_STOCK });
  });
});

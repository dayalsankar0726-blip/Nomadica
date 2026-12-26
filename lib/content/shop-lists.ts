// The website's Shop pages whose products the admin ticks in the dashboard: Shop All, New
// Arrivals and Best Sellers. Each selection is a store collection with one of these handles.
//  - New Arrivals and Best Sellers show only that collection: empty until products are chosen.
//  - Shop All shows every product until the admin saves a selection for the first time
//    (settings.productPages.shopAll), so the shop never goes empty by surprise.
// Shared by the storefront (lib/shopify/products.ts) and the dashboard (Shop menu).

export type ShopListKind = 'all' | 'new' | 'best';
export type ShopListSlug = 'shop-all' | 'new-arrivals' | 'best-sellers';

export const SHOP_LISTS: Record<ShopListSlug, {
  kind: ShopListKind;
  title: string;
  /** The website page. */
  path: string;
  /** Collection handles that hold the selection, first match wins. */
  handles: string[];
}> = {
  'shop-all': { kind: 'all', title: 'Shop All', path: '/shop', handles: ['shop-all'] },
  'new-arrivals': { kind: 'new', title: 'New Arrivals', path: '/shop/new-arrivals', handles: ['new-arrivals', 'new-arrival', 'new'] },
  'best-sellers': { kind: 'best', title: 'Best Sellers', path: '/shop/best-sellers', handles: ['best-sellers', 'bestsellers', 'best-seller'] },
};

export const SHOP_LIST_SLUGS = Object.keys(SHOP_LISTS) as ShopListSlug[];

/** Collection handles for a list kind. */
export function listHandles(kind: ShopListKind): string[] {
  return SHOP_LIST_SLUGS.map((s) => SHOP_LISTS[s]).find((l) => l.kind === kind)!.handles;
}

/** The shop page a collection handle belongs to, or null for a normal collection. */
export function shopListOf(handle: string): ShopListSlug | null {
  return SHOP_LIST_SLUGS.find((s) => SHOP_LISTS[s].handles.includes(handle)) ?? null;
}

/** Normal collections only: Shop All, New Arrivals and Best Sellers have their own pages. */
export const withoutShopLists = <T extends { handle: string }>(collections: T[]): T[] => collections.filter((c) => !shopListOf(c.handle));

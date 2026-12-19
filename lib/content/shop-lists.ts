// The website's Shop → New Arrivals and Shop → Best Sellers pages. Each shows the products of a
// store collection with one of these handles when it exists (and is shown on the website),
// otherwise it fills itself from Shopify's sort: newest first, or best selling.
// Shared by the storefront (lib/shopify/products.ts) and the dashboard (Shop menu).

export type ShopListKind = 'new' | 'best';
export type ShopListSlug = 'new-arrivals' | 'best-sellers';

export const SHOP_LISTS: Record<ShopListSlug, {
  kind: ShopListKind;
  title: string;
  /** The website page. */
  path: string;
  /** Collection handles that take over the page, first match wins. */
  handles: string[];
  /** What the page shows when there's no such collection. */
  automatic: string;
}> = {
  'new-arrivals': {
    kind: 'new',
    title: 'New Arrivals',
    path: '/shop/new-arrivals',
    handles: ['new-arrivals', 'new-arrival', 'new'],
    automatic: 'your newest products, newest first',
  },
  'best-sellers': {
    kind: 'best',
    title: 'Best Sellers',
    path: '/shop/best-sellers',
    handles: ['best-sellers', 'bestsellers', 'best-seller'],
    automatic: 'your best-selling products, from Shopify’s sales',
  },
};

export const SHOP_LIST_SLUGS = Object.keys(SHOP_LISTS) as ShopListSlug[];

/** Collection handles for a list kind ("new" / "best"). */
export function listHandles(kind: ShopListKind): string[] {
  return SHOP_LISTS[kind === 'new' ? 'new-arrivals' : 'best-sellers'].handles;
}

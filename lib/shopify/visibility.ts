// lib/shopify/visibility.ts
//
// Which products customers can see. Once the admin has chosen the Shop All products, a product
// that isn't selected on any page is hidden everywhere: listings, search, its own page, the
// sitemap and checkout. "Selected" means it is on Home, or in a collection shown on the website
// (Shop All, New Arrivals and Best Sellers are collections too, see lib/content/shop-lists.ts).
// Until that first choice nothing is hidden. Shopify itself isn't changed.
import { cache } from 'react';
import { getPageSections } from '@/lib/content/read';
import type { Section } from '@/lib/content/sections';
import { getSiteSettings } from '@/lib/settings/server';

const numericId = (id: string) => id.split('/').pop() ?? id;

/** Products picked in the given home sections, by number. */
export function pickedOnHome(sections: Pick<Section, 'type' | 'data'>[]): Set<string> {
  return new Set(
    sections.flatMap((s) => {
      const d = s.data as { source?: string; productIds?: string[] };
      return s.type === 'product_row' && d.source === 'picked' ? (d.productIds ?? []).map(numericId) : [];
    }),
  );
}

/** The product fields needed to decide. Every Storefront query must ask for `collections`. */
type Placed = { id?: string; collections?: { edges?: unknown[] } | null };

export const productVisibility = cache(async (): Promise<{ hiding: boolean; shown: (p: unknown) => boolean }> => {
  if (!(await getSiteSettings()).productPages.shopAll) return { hiding: false, shown: () => true };
  const home = pickedOnHome(await getPageSections('home'));
  return {
    hiding: true,
    shown: (p) => {
      const product = p as Placed | null;
      return !!product && ((product.collections?.edges?.length ?? 0) > 0 || home.has(numericId(String(product.id ?? ''))));
    },
  };
});

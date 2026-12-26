// lib/content/placements.ts
//
// Where each product shows on the website, for the Products list in the dashboard. The same
// rule as the website (lib/shopify/visibility.ts). Server only.
import { createUserClient } from './supabase-server';
import { collectionsBackend } from './collections-backend';
import { demoStore, isDemo } from './demo';
import type { ProductsBackend } from './products-backend';
import { SHOP_LISTS, shopListOf } from './shop-lists';
import { getSiteSettingsForAdmin } from '@/lib/settings/server';
import { pickedOnHome } from '@/lib/shopify/visibility';
import type { Section } from './sections';

type Row = Pick<Section, 'type' | 'data'>;

async function homeSections(): Promise<Row[]> {
  if (await isDemo()) return demoStore().sections.filter((s) => s.is_active) as Row[];
  const { data, error } = await (await createUserClient()).from('sections').select('type, data').eq('page', 'home').eq('is_active', true);
  if (error) throw error;
  return (data ?? []) as Row[];
}

/**
 * Page names by product id, e.g. ["Shop All", "Home", "Beach Vibes"]; an empty list means the
 * product is hidden from customers. Null when it couldn't be worked out.
 */
export async function productPlacements(backend: ProductsBackend, ids: string[]): Promise<Record<string, string[]> | null> {
  try {
    const collections = await collectionsBackend();
    if (!collections) return null;
    const [memberships, all, sections, settings] = await Promise.all([backend.collectionsOf(ids), collections.list(), homeSections(), getSiteSettingsForAdmin()]);
    const shown = new Map(all.filter((c) => c.published).map((c) => [c.id, c]));
    const home = pickedOnHome(sections);
    return Object.fromEntries(
      ids.map((id) => {
        const names = new Set<string>();
        // Until the first Shop All choice, that page shows everything.
        if (!settings.productPages.shopAll) names.add('Shop All');
        if (home.has(id.split('/').pop() ?? '')) names.add('Home');
        for (const cid of memberships[id] ?? []) {
          const c = shown.get(cid);
          if (!c) continue;
          const page = shopListOf(c.handle);
          names.add(page ? SHOP_LISTS[page].title : c.title);
        }
        return [id, [...names]];
      }),
    );
  } catch (err) {
    console.error('Could not work out where products are shown:', err);
    return null;
  }
}

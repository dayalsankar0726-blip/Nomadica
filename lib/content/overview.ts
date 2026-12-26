// lib/content/overview.ts
//
// Everything the admin's Overview page shows: sales (from Shopify orders, or made-up orders
// in local demo mode) and a summary of the website content managed in the dashboard.
import { getAdminClient } from '@/lib/shopify/admin';
import { fetchRecentOrders } from '@/lib/shopify/orders-analytics';
import { buildSalesOverview, type SalesOverview } from './analytics';
import { demoStore, isDemo } from './demo';
import { stockState } from './inventory';
import { productsBackend } from './products-backend';
import { createUserClient } from './supabase-server';

export type SalesResult =
  | { state: 'ok'; data: SalesOverview; demo: boolean }
  | { state: 'not-connected' }
  | { state: 'error' };

export async function loadSales(): Promise<SalesResult> {
  if (await isDemo()) {
    const { demoOrders } = await import('./demo-orders');
    return { state: 'ok', data: buildSalesOverview(await demoOrders()), demo: true };
  }
  const client = getAdminClient();
  if (!client) return { state: 'not-connected' };
  try {
    return { state: 'ok', data: buildSalesOverview(await fetchRecentOrders(client)), demo: false };
  } catch (err) {
    console.error('Could not load orders for the overview:', err);
    return { state: 'error' };
  }
}

export interface ContentSummary {
  sections: number;
  hiddenSections: number;
  videos: number;
}

export async function loadContentSummary(): Promise<ContentSummary | null> {
  try {
    if (await isDemo()) {
      const s = demoStore();
      return { sections: s.sections.length, hiddenSections: s.sections.filter((x) => !x.is_active).length, videos: s.videos.length };
    }
    const db = await createUserClient();
    const [{ data: sections }, { count: videos }] = await Promise.all([
      db.from('sections').select('is_active').eq('page', 'home'),
      db.from('travel_videos').select('id', { count: 'exact', head: true }),
    ]);
    const rows = (sections ?? []) as { is_active: boolean }[];
    return { sections: rows.length, hiddenSections: rows.filter((r) => !r.is_active).length, videos: videos ?? 0 };
  } catch (err) {
    console.error('Could not load the content summary:', err);
    return null;
  }
}

/** How many products have run out (the Inventory page's "Out of stock" number); null when unknown. */
export async function loadOutOfStock(): Promise<number | null> {
  try {
    const list = await (await productsBackend())?.inventory();
    return list ? list.items.filter((i) => stockState(i) === 'out').length : null;
  } catch (err) {
    console.error('Could not load the stock for the overview:', err);
    return null;
  }
}

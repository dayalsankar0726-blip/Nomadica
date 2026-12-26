// lib/shopify/orders-analytics.ts
//
// Loads the last 60 days of orders from Shopify for the admin's Overview page (Admin API,
// scope read_orders). Only order numbers, amounts, statuses and products are read: no
// customer names or addresses. Cached for 5 minutes so the page stays quick.
import type { ShopifyAdminClient } from './client';
import type { SalesOrder } from '@/lib/content/analytics';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function fetchRecentOrders(client: ShopifyAdminClient, days = 60): Promise<SalesOrder[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const out: SalesOrder[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 8; page++) {
    const data: Json = await client.request(
      `query OverviewOrders($cursor: String, $q: String) {
        orders(first: 250, after: $cursor, query: $q, sortKey: CREATED_AT, reverse: true) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id name createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus
            currentTotalPriceSet { shopMoney { amount } }
            lineItems(first: 30) {
              nodes {
                title quantity
                originalTotalSet { shopMoney { amount } }
                product { id productType featuredMedia { preview { image { url } } } collections(first: 1) { nodes { title } } }
              }
            }
          }
        }
      }`,
      { cursor, q: `created_at:>='${since}'` },
      'admin',
      { next: { revalidate: 300, tags: ['admin:sales'] } },
    );
    for (const o of data.orders.nodes as Json[]) {
      out.push({
        id: o.id,
        name: o.name,
        createdAt: o.createdAt,
        total: Number(o.currentTotalPriceSet?.shopMoney?.amount ?? 0),
        cancelled: !!o.cancelledAt,
        financialStatus: o.displayFinancialStatus ?? '',
        fulfillmentStatus: o.displayFulfillmentStatus ?? '',
        items: (o.lineItems?.nodes ?? []).map((li: Json) => ({
          productId: li.product?.id ?? null,
          title: li.title,
          imageUrl: li.product?.featuredMedia?.preview?.image?.url ?? null,
          category: li.product?.collections?.nodes?.[0]?.title || li.product?.productType || 'Other',
          quantity: li.quantity ?? 0,
          amount: Number(li.originalTotalSet?.shopMoney?.amount ?? 0),
        })),
      });
    }
    if (!data.orders.pageInfo.hasNextPage) break;
    cursor = data.orders.pageInfo.endCursor;
  }
  return out;
}

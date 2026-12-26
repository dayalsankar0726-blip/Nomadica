// lib/content/demo-orders.ts
//
// Made-up orders for the Overview page in local demo mode, built from the demo products and
// collections. The same every time (seeded), so the charts don't jump around on reload.
import type { SalesOrder } from './analytics';
import { demoProductStore } from './demo-products';
import { demoCollectionIdsFor, demoCollections } from './demo-collections';

function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export async function demoOrders(now = new Date()): Promise<SalesOrder[]> {
  const rand = random(20261217);
  const products = demoProductStore();
  const titles = new Map((await demoCollections.list()).map((c) => [c.id, c.title.replace(/ Collection$/, '')]));
  const category = (productId: string) => titles.get(demoCollectionIdsFor(productId)[0] ?? '') ?? 'Other';
  const orders: SalesOrder[] = [];
  const DAY = 24 * 60 * 60 * 1000;
  let n = 1300;
  for (let d = 59; d >= 0; d--) {
    // A gentle upward trend with weekend bumps.
    const day = new Date(now.getTime() - d * DAY);
    const weekend = [0, 6].includes(day.getUTCDay()) ? 2 : 0;
    const count = Math.floor(2 + rand() * 4 + (60 - d) / 18 + weekend);
    for (let k = 0; k < count; k++) {
      const lines = 1 + Math.floor(rand() * 2);
      const items = Array.from({ length: lines }, () => {
        const p = products[Math.floor(rand() * products.length)];
        const quantity = 1 + Math.floor(rand() * 2);
        const price = Number(p.variants[0]?.price ?? 799);
        return { productId: p.id, title: p.title, imageUrl: p.images[0]?.url ?? null, category: category(p.id), quantity, amount: price * quantity };
      });
      const r = rand();
      const createdAt = new Date(day.getTime() - Math.floor(rand() * 20) * 60 * 60 * 1000).toISOString();
      orders.push({
        id: `gid://shopify/Order/${n}`,
        name: `#${n++}`,
        createdAt,
        total: items.reduce((s, i) => s + i.amount, 0) + (r < 0.3 ? 79 : 0),
        cancelled: r > 0.97,
        financialStatus: r < 0.15 ? 'PENDING' : r > 0.95 && r <= 0.97 ? 'REFUNDED' : 'PAID',
        fulfillmentStatus: d > 6 ? 'FULFILLED' : d > 2 ? 'PARTIALLY_FULFILLED' : 'UNFULFILLED',
        items,
      });
    }
  }
  return orders;
}

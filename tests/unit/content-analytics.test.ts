import { describe, expect, it } from 'vitest';
import { buildSalesOverview, orderStatus, type SalesOrder } from '@/lib/content/analytics';

const now = new Date('2026-12-17T12:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
const order = (id: number, d: number, total: number, extra: Partial<SalesOrder> = {}): SalesOrder => ({
  id: `o${id}`,
  name: `#${id}`,
  createdAt: daysAgo(d),
  total,
  cancelled: false,
  financialStatus: 'PAID',
  fulfillmentStatus: 'UNFULFILLED',
  items: [{ productId: 'p1', title: 'Trek Tee', imageUrl: null, category: 'Adventure', quantity: 1, amount: total }],
  ...extra,
});

describe('sales overview', () => {
  const orders = [
    order(1, 1, 1000),
    order(2, 5, 500, { items: [{ productId: 'p2', title: 'Beach Tee', imageUrl: null, category: 'Beach', quantity: 2, amount: 500 }] }),
    order(3, 3, 900, { cancelled: true }),
    order(4, 40, 750), // previous period
  ];
  const o = buildSalesOverview(orders, now);

  it('adds up the last 30 days without cancelled orders', () => {
    expect(o.kpis.revenue.value).toBe(1500);
    expect(o.kpis.orders.value).toBe(2);
    expect(o.kpis.items.value).toBe(3);
    expect(o.kpis.averageOrder.value).toBe(750);
  });
  it('compares with the 30 days before', () => {
    expect(o.kpis.revenue.change).toBe(100); // 1500 vs 750
    expect(o.kpis.orders.change).toBe(100);
  });
  it('builds one point per day', () => {
    expect(o.daily).toHaveLength(30);
    expect(o.daily.reduce((n, d) => n + d.revenue, 0)).toBe(1500);
  });
  it('splits sales by category and ranks best sellers', () => {
    expect(o.categories.map((c) => [c.name, Math.round(c.share)])).toEqual([['Adventure', 67], ['Beach', 33]]);
    expect(o.topProducts[0]).toMatchObject({ title: 'Trek Tee', revenue: 1000, change: 33.33333333333333 });
    expect(o.topProducts[1]).toMatchObject({ title: 'Beach Tee', units: 2, change: null });
  });
  it('lists the newest orders first, including cancelled ones', () => {
    expect(o.recent.map((r) => [r.name, r.status])).toEqual([['#1', 'Paid'], ['#3', 'Cancelled'], ['#2', 'Paid']]);
  });
  it('has no change figure when there is nothing to compare with', () => {
    expect(buildSalesOverview([order(1, 1, 100)], now).kpis.revenue.change).toBeNull();
  });
});

describe('order status', () => {
  it('reads Shopify statuses the way staff do', () => {
    expect(orderStatus({ cancelled: false, financialStatus: 'PENDING', fulfillmentStatus: 'UNFULFILLED' })).toBe('Payment pending');
    expect(orderStatus({ cancelled: false, financialStatus: 'PAID', fulfillmentStatus: 'FULFILLED' })).toBe('Delivered');
    expect(orderStatus({ cancelled: false, financialStatus: 'REFUNDED', fulfillmentStatus: 'FULFILLED' })).toBe('Refunded');
  });
});

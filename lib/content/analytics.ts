// lib/content/analytics.ts
//
// Sales numbers for the admin's Overview page, worked out from a list of orders: totals for
// the last 30 days compared with the 30 days before, a day-by-day chart, sales by category,
// best sellers and the latest orders. Pure functions, so they're easy to test.

export interface SalesLineItem {
  productId: string | null;
  title: string;
  imageUrl: string | null;
  category: string;
  quantity: number;
  /** Line total in rupees, before order-level discounts. */
  amount: number;
}

export interface SalesOrder {
  id: string;
  name: string;
  createdAt: string;
  /** What the customer pays now (after discounts and refunds), in rupees. */
  total: number;
  cancelled: boolean;
  /** Shopify's financial status, e.g. PAID, PENDING, REFUNDED. */
  financialStatus: string;
  /** Shopify's fulfilment status, e.g. UNFULFILLED, FULFILLED. */
  fulfillmentStatus: string;
  items: SalesLineItem[];
}

export interface Kpi {
  value: number;
  /** Percent change against the previous period; null when there is nothing to compare with. */
  change: number | null;
  /** Daily values across the period, for the little chart on the card. */
  spark: number[];
}

export interface SalesOverview {
  days: number;
  from: string;
  to: string;
  kpis: { revenue: Kpi; orders: Kpi; items: Kpi; averageOrder: Kpi };
  daily: { date: string; revenue: number; orders: number }[];
  categories: { name: string; revenue: number; share: number }[];
  topProducts: { title: string; imageUrl: string | null; orders: number; units: number; revenue: number; change: number | null }[];
  recent: { id: string; name: string; createdAt: string; items: number; total: number; status: OrderStatus }[];
}

export type OrderStatus = 'Delivered' | 'Shipped' | 'Paid' | 'Payment pending' | 'Refunded' | 'Cancelled';

const DAY = 24 * 60 * 60 * 1000;

/** A short label for an order's state, the way staff think about it. */
export function orderStatus(o: Pick<SalesOrder, 'cancelled' | 'financialStatus' | 'fulfillmentStatus'>): OrderStatus {
  if (o.cancelled) return 'Cancelled';
  const fin = o.financialStatus.toUpperCase();
  const ful = o.fulfillmentStatus.toUpperCase();
  if (fin === 'REFUNDED') return 'Refunded';
  if (ful === 'FULFILLED') return 'Delivered';
  if (ful === 'PARTIALLY_FULFILLED' || ful === 'IN_PROGRESS') return 'Shipped';
  if (fin === 'PENDING' || fin === 'AUTHORIZED' || fin === 'PARTIALLY_PAID') return 'Payment pending';
  return 'Paid';
}

const pct = (now: number, before: number): number | null => (before > 0 ? ((now - before) / before) * 100 : null);
const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Orders that count as sales: everything except cancelled and fully refunded orders. */
const counts = (o: SalesOrder) => !o.cancelled && o.financialStatus.toUpperCase() !== 'REFUNDED';

export function buildSalesOverview(orders: SalesOrder[], now: Date = new Date(), days = 30): SalesOverview {
  const end = now.getTime();
  const start = end - days * DAY;
  const prevStart = start - days * DAY;
  const at = (o: SalesOrder) => new Date(o.createdAt).getTime();
  const current = orders.filter((o) => at(o) > start && at(o) <= end);
  const previous = orders.filter((o) => at(o) > prevStart && at(o) <= start);
  const sold = current.filter(counts);
  const soldBefore = previous.filter(counts);

  const sum = (list: SalesOrder[], f: (o: SalesOrder) => number) => list.reduce((n, o) => n + f(o), 0);
  const units = (o: SalesOrder) => o.items.reduce((n, i) => n + i.quantity, 0);

  // Day-by-day series (oldest first).
  // Buckets are 24-hour slices ending now, so every order in the period lands in one.
  const daily = Array.from({ length: days }, (_, i) => ({ date: dayKey(start + (i + 1) * DAY), revenue: 0, orders: 0, items: 0 }));
  for (const o of sold) {
    const d = daily[Math.min(days - 1, Math.max(0, Math.floor((at(o) - start) / DAY)))];
    d.revenue += o.total;
    d.orders += 1;
    d.items += units(o);
  }

  const revenue = sum(sold, (o) => o.total);
  const revenueBefore = sum(soldBefore, (o) => o.total);
  const items = sum(sold, units);
  const itemsBefore = sum(soldBefore, units);
  const aov = sold.length ? revenue / sold.length : 0;
  const aovBefore = soldBefore.length ? revenueBefore / soldBefore.length : 0;

  // Sales by category.
  const cats = new Map<string, number>();
  for (const o of sold) for (const i of o.items) cats.set(i.category || 'Other', (cats.get(i.category || 'Other') ?? 0) + i.amount);
  const catTotal = [...cats.values()].reduce((a, b) => a + b, 0);
  // The four biggest by name; everything else (and uncategorised sales) is "Other".
  const named = [...cats.entries()].filter(([name]) => name !== 'Other').sort((a, b) => b[1] - a[1]);
  const top = named.slice(0, 4);
  const rest = named.slice(4).reduce((n, [, v]) => n + v, 0) + (cats.get('Other') ?? 0);
  const categories = [...top, ...(rest > 0 ? [['Other', rest] as [string, number]] : [])].map(([name, value]) => ({
    name,
    revenue: value,
    share: catTotal ? (value / catTotal) * 100 : 0,
  }));

  // Best sellers by revenue, with change against the previous period.
  type Agg = { title: string; imageUrl: string | null; orders: Set<string>; units: number; revenue: number };
  const aggregate = (list: SalesOrder[]) => {
    const m = new Map<string, Agg>();
    for (const o of list) {
      for (const i of o.items) {
        const key = i.productId ?? i.title;
        const a = m.get(key) ?? { title: i.title, imageUrl: i.imageUrl, orders: new Set<string>(), units: 0, revenue: 0 };
        a.orders.add(o.id);
        a.units += i.quantity;
        a.revenue += i.amount;
        m.set(key, a);
      }
    }
    return m;
  };
  const nowAgg = aggregate(sold);
  const beforeAgg = aggregate(soldBefore);
  const topProducts = [...nowAgg.entries()]
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 5)
    .map(([key, a]) => ({
      title: a.title,
      imageUrl: a.imageUrl,
      orders: a.orders.size,
      units: a.units,
      revenue: a.revenue,
      change: pct(a.revenue, beforeAgg.get(key)?.revenue ?? 0),
    }));

  const recent = [...current]
    .sort((a, b) => at(b) - at(a))
    .slice(0, 5)
    .map((o) => ({ id: o.id, name: o.name, createdAt: o.createdAt, items: units(o), total: o.total, status: orderStatus(o) }));

  return {
    days,
    from: new Date(start + DAY).toISOString(),
    to: now.toISOString(),
    kpis: {
      revenue: { value: revenue, change: pct(revenue, revenueBefore), spark: daily.map((d) => d.revenue) },
      orders: { value: sold.length, change: pct(sold.length, soldBefore.length), spark: daily.map((d) => d.orders) },
      items: { value: items, change: pct(items, itemsBefore), spark: daily.map((d) => d.items) },
      averageOrder: { value: aov, change: pct(aov, aovBefore), spark: daily.map((d) => (d.orders ? d.revenue / d.orders : 0)) },
    },
    daily: daily.map(({ date, revenue: r, orders: n }) => ({ date, revenue: r, orders: n })),
    categories,
    topProducts,
    recent,
  };
}

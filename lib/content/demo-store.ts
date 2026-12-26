// lib/content/demo-store.ts
//
// Pretend orders and customers for local demo mode. Orders come from the same made-up sales
// as the Dashboard; customers are invented people with example.com emails and 90000 phones.
import type { SalesOrder } from './analytics';
import { demoOrders } from './demo-orders';
import { demoProductStore } from './demo-products';
import {
  FILTER_STATUSES, orderStatus,
  type CustomerDetail, type CustomerSummary, type OrderDetail, type OrderFilter, type OrderSummary, type Page,
} from './store';

const PAGE = 50;

/** A size (and colour) the demo product really has, fixed per order. */
function variantFor(productId: string, n: number): string {
  const variants = demoProductStore().find((p) => p.id === productId)?.variants ?? [];
  return variants.length ? variants[n % variants.length].options.join(' / ') : ['S', 'M', 'L', 'XL'][n % 4];
}
const PEOPLE = [
  ['Aarav Mehta', 'Mumbai', 'Maharashtra', '400050'],
  ['Diya Nair', 'Kochi', 'Kerala', '682016'],
  ['Kabir Singh', 'New Delhi', 'Delhi', '110017'],
  ['Ananya Rao', 'Bengaluru', 'Karnataka', '560034'],
  ['Rohan Das', 'Kolkata', 'West Bengal', '700019'],
  ['Meera Iyer', 'Chennai', 'Tamil Nadu', '600020'],
  ['Ishaan Kapoor', 'Pune', 'Maharashtra', '411001'],
  ['Saanvi Joshi', 'Jaipur', 'Rajasthan', '302001'],
  ['Vihaan Reddy', 'Hyderabad', 'Telangana', '500034'],
  ['Tara Fernandes', 'Panaji', 'Goa', '403001'],
  ['Arjun Menon', 'Thiruvananthapuram', 'Kerala', '695001'],
  ['Nisha Gupta', 'Lucknow', 'Uttar Pradesh', '226001'],
] as const;

const customerGid = (i: number) => `gid://shopify/Customer/${7700 + i}`;
const orderNumber = (o: SalesOrder) => Number(o.name.replace('#', ''));
/** Which pretend person placed an order: fixed per order number. */
const personFor = (o: SalesOrder) => (orderNumber(o) * 7) % PEOPLE.length;

function summary(o: SalesOrder): OrderSummary {
  const p = personFor(o);
  return {
    id: o.id,
    name: o.name,
    createdAt: o.createdAt,
    total: o.total,
    items: o.items.reduce((n, i) => n + i.quantity, 0),
    customer: { id: customerGid(p), name: PEOPLE[p][0] },
    status: orderStatus(o),
    payment: orderNumber(o) % 3 === 0 ? 'COD' : 'Online',
  };
}

function person(i: number, orders: SalesOrder[]): CustomerSummary {
  const [name, city] = PEOPLE[i];
  const mine = orders.filter((o) => personFor(o) === i);
  const first = name.split(' ')[0].toLowerCase();
  return {
    id: customerGid(i),
    name,
    email: `${first}@example.com`,
    phone: `+91 90000 ${String(10000 + i * 111).slice(-5)}`,
    city,
    orders: mine.length,
    spent: mine.filter((o) => !o.cancelled).reduce((n, o) => n + o.total, 0),
    createdAt: mine.at(-1)?.createdAt ?? new Date().toISOString(),
    lastOrderAt: mine[0]?.createdAt ?? null,
  };
}

const page = <T,>(all: T[], after: string | null): Page<T> => {
  const start = after && /^\d+$/.test(after) ? Number(after) : 0;
  return { items: all.slice(start, start + PAGE), next: start + PAGE < all.length ? String(start + PAGE) : null };
};

const matches = (term: string, ...fields: string[]) => {
  const t = term.toLowerCase().replace(/^#/, '');
  return !t || fields.some((f) => f.toLowerCase().replace(/^#/, '').includes(t));
};

/** Newest first, as Shopify lists them. */
const allOrders = async () => (await demoOrders()).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const demoStore = {
  async listOrders(term: string, filter: OrderFilter, after: string | null): Promise<Page<OrderSummary>> {
    const statuses = FILTER_STATUSES[filter];
    const rows = (await allOrders())
      .map(summary)
      .filter((o) => (!statuses || statuses.includes(o.status)) && matches(term, o.name, o.customer?.name ?? ''));
    return page(rows, after);
  },

  async getOrder(id: string): Promise<OrderDetail | null> {
    const orders = await allOrders();
    const o = orders.find((x) => x.id === id);
    if (!o) return null;
    const s = summary(o);
    const p = personFor(o);
    const who = person(p, orders);
    const [name, city, state, pin] = PEOPLE[p];
    const subtotal = o.items.reduce((n, i) => n + i.amount, 0);
    const refunded = o.financialStatus === 'REFUNDED' ? o.total : 0;
    const shipped = s.status === 'Shipped' || s.status === 'Delivered';
    return {
      ...s,
      financialStatus: o.financialStatus,
      fulfillmentStatus: o.fulfillmentStatus,
      cancelReason: o.cancelled ? 'CUSTOMER' : null,
      note: '',
      tags: ['nomadica-web', ...(s.payment === 'COD' ? ['cod'] : [])],
      lines: o.items.map((i) => ({
        title: i.title,
        variant: variantFor(i.productId ?? '', orderNumber(o)),
        sku: '',
        quantity: i.quantity,
        unitPrice: i.amount / i.quantity,
        total: i.amount,
        imageUrl: i.imageUrl,
        productId: i.productId,
      })),
      money: { subtotal, shipping: o.total - subtotal, discounts: 0, tax: 0, refunded, total: o.total - refunded },
      contact: { email: who.email, phone: who.phone, orders: who.orders },
      shippingAddress: { name, lines: [`${12 + p}, Sample Street`, `${city}, ${state}, ${pin}`, 'India'], phone: who.phone },
      shipments: shipped
        ? [{ status: 'SUCCESS', createdAt: new Date(new Date(o.createdAt).getTime() + 864e5).toISOString(), company: 'Delhivery', number: `DEMO${orderNumber(o)}`, url: '' }]
        : [],
      refunds: refunded ? [{ createdAt: o.createdAt, amount: refunded, note: 'Demo refund' }] : [],
    };
  },

  async listCustomers(term: string, after: string | null): Promise<Page<CustomerSummary>> {
    const orders = await allOrders();
    const rows = PEOPLE.map((_, i) => person(i, orders))
      .filter((c) => matches(term, c.name, c.email, c.phone, c.city))
      .sort((a, b) => (b.lastOrderAt ?? '').localeCompare(a.lastOrderAt ?? ''));
    return page(rows, after);
  },

  async getCustomer(id: string): Promise<CustomerDetail | null> {
    const i = PEOPLE.findIndex((_, k) => customerGid(k) === id);
    if (i < 0) return null;
    const orders = await allOrders();
    const c = person(i, orders);
    const [name, city, state, pin] = PEOPLE[i];
    return {
      ...c,
      note: '',
      tags: c.orders >= 10 ? ['repeat'] : [],
      address: { name, lines: [`${12 + i}, Sample Street`, `${city}, ${state}, ${pin}`, 'India'], phone: c.phone },
      recentOrders: orders.filter((o) => personFor(o) === i).slice(0, 20).map(summary),
    };
  },
};

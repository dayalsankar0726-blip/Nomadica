// lib/content/store.ts
//
// Shared types and helpers for the admin's Orders and Customers pages (read from Shopify).
// No server-only imports, so client components can use them.
import { orderStatus, type OrderStatus } from './analytics';

export type { OrderStatus };
export { orderStatus };

/** One row of the Orders list. */
export interface OrderSummary {
  id: string;
  name: string;
  createdAt: string;
  total: number;
  items: number;
  customer: { id: string | null; name: string } | null;
  status: OrderStatus;
  payment: 'COD' | 'Online' | 'Other';
}

export interface OrderLine {
  title: string;
  variant: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  total: number;
  imageUrl: string | null;
  productId: string | null;
}

export interface PostalAddress {
  name: string;
  lines: string[];
  phone: string;
}

export interface OrderDetail extends OrderSummary {
  financialStatus: string;
  fulfillmentStatus: string;
  cancelReason: string | null;
  note: string;
  tags: string[];
  lines: OrderLine[];
  money: { subtotal: number; shipping: number; discounts: number; tax: number; refunded: number; total: number };
  contact: { email: string; phone: string; orders: number } | null;
  shippingAddress: PostalAddress | null;
  shipments: { status: string; createdAt: string; company: string; number: string; url: string }[];
  refunds: { createdAt: string; amount: number; note: string }[];
}

/** One row of the Customers list. */
export interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  orders: number;
  spent: number;
  createdAt: string;
  lastOrderAt: string | null;
}

export interface CustomerDetail extends CustomerSummary {
  note: string;
  tags: string[];
  address: PostalAddress | null;
  recentOrders: OrderSummary[];
}

export interface Page<T> {
  items: T[];
  /** Cursor for the next page, or null on the last page. */
  next: string | null;
}

/** Order list filters. Each one maps to a Shopify order search. */
export const ORDER_FILTERS = {
  all: { label: 'All', query: '' },
  unfulfilled: { label: 'To ship', query: 'fulfillment_status:unshipped -status:cancelled' },
  shipped: { label: 'Shipped', query: 'fulfillment_status:shipped' },
  pending: { label: 'Payment pending', query: 'financial_status:pending -status:cancelled' },
  refunded: { label: 'Refunded', query: 'financial_status:refunded' },
  cancelled: { label: 'Cancelled', query: 'status:cancelled' },
} as const;
export type OrderFilter = keyof typeof ORDER_FILTERS;
export const isOrderFilter = (v: unknown): v is OrderFilter => typeof v === 'string' && Object.hasOwn(ORDER_FILTERS, v);

/** Which statuses each filter shows, for the demo store and tests. */
export const FILTER_STATUSES: Record<OrderFilter, OrderStatus[] | null> = {
  all: null,
  unfulfilled: ['Paid', 'Payment pending'],
  shipped: ['Shipped', 'Delivered'],
  pending: ['Payment pending'],
  refunded: ['Refunded'],
  cancelled: ['Cancelled'],
};

/** COD orders from our checkout carry the "cod" tag or a cash gateway; the rest are paid online. */
export function paymentKind(tags: string[], gateways: string[]): OrderSummary['payment'] {
  const all = [...tags, ...gateways].map((t) => t.toLowerCase());
  if (all.some((t) => t === 'cod' || t.includes('cash on delivery') || t.includes('(cod)'))) return 'COD';
  if (gateways.length) return 'Online';
  return 'Other';
}

/** Search text is passed to Shopify's search; keep it to letters, numbers and a few symbols. */
export const cleanSearch = (term: string) => term.replace(/[^\p{L}\p{N}\s@.#+'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

/** Shopify cursors are opaque base64-ish strings; reject anything else from the URL. */
export const cleanCursor = (c: unknown) => (typeof c === 'string' && /^[A-Za-z0-9+/=_-]{1,400}$/.test(c) ? c : null);

export const isOrderGid = (v: string) => /^gid:\/\/shopify\/Order\/\d+$/.test(v);
export const isCustomerGid = (v: string) => /^gid:\/\/shopify\/Customer\/\d+$/.test(v);

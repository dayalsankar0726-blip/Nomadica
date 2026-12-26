// lib/shopify/store-admin.ts
//
// Reads orders and customers from the Shopify Admin API (2026-10) for the admin's Orders and
// Customers pages. Read-only. Needs the read_orders and read_customers scopes, and the app's
// "protected customer data" access (name, email, phone, address) for customer details.
//
// Customer details are personal data: never cached (the client fetches with no-store) and
// never logged.
//
// To check against the live store on the first real test: Customer.defaultEmailAddress /
// defaultPhoneNumber / numberOfOrders, Order.fulfillments(first:) and trackingInfo(first:).
import type { ShopifyAdminClient } from './client';
import {
  orderStatus, paymentKind,
  type CustomerDetail, type CustomerSummary, type OrderDetail, type OrderSummary, type Page, type PostalAddress,
} from '@/lib/content/store';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const PAGE = 50;
const money = (m: Json | null | undefined) => Number(m?.shopMoney?.amount ?? m?.amount ?? 0);

const ORDER_ROW = `
  id name createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus tags paymentGatewayNames
  currentTotalPriceSet { shopMoney { amount } }
  currentSubtotalLineItemsQuantity
  customer { id displayName }
`;

function orderRow(o: Json): OrderSummary {
  return {
    id: o.id,
    name: o.name,
    createdAt: o.createdAt,
    total: money(o.currentTotalPriceSet),
    items: o.currentSubtotalLineItemsQuantity ?? 0,
    customer: o.customer ? { id: o.customer.id, name: o.customer.displayName || 'Customer' } : null,
    status: orderStatus({ cancelled: !!o.cancelledAt, financialStatus: o.displayFinancialStatus ?? '', fulfillmentStatus: o.displayFulfillmentStatus ?? '' }),
    payment: paymentKind(o.tags ?? [], o.paymentGatewayNames ?? []),
  };
}

function address(a: Json | null | undefined): PostalAddress | null {
  if (!a) return null;
  const cityLine = [a.city, a.province, a.zip].filter(Boolean).join(', ');
  return {
    name: a.name ?? '',
    lines: [a.address1, a.address2, cityLine, a.country].filter((x: unknown): x is string => typeof x === 'string' && x.trim() !== ''),
    phone: a.phone ?? '',
  };
}

export class ShopifyStoreAdmin {
  constructor(private client: ShopifyAdminClient) {}

  async listOrders(search: string, after: string | null): Promise<Page<OrderSummary>> {
    const data: Json = await this.client.request(
      `query AdminOrders($q: String, $after: String) {
        orders(first: ${PAGE}, after: $after, query: $q, sortKey: CREATED_AT, reverse: true) {
          pageInfo { hasNextPage endCursor }
          nodes { ${ORDER_ROW} }
        }
      }`,
      { q: search || null, after },
    );
    return {
      items: (data.orders.nodes as Json[]).map(orderRow),
      next: data.orders.pageInfo.hasNextPage ? data.orders.pageInfo.endCursor : null,
    };
  }

  async getOrder(id: string): Promise<OrderDetail | null> {
    const data: Json = await this.client.request(
      `query AdminOrder($id: ID!) {
        order(id: $id) {
          ${ORDER_ROW}
          cancelReason note
          subtotalPriceSet { shopMoney { amount } }
          totalShippingPriceSet { shopMoney { amount } }
          totalDiscountsSet { shopMoney { amount } }
          totalTaxSet { shopMoney { amount } }
          totalRefundedSet { shopMoney { amount } }
          customer { id displayName numberOfOrders defaultEmailAddress { emailAddress } defaultPhoneNumber { phoneNumber } }
          shippingAddress { name address1 address2 city province zip country phone }
          lineItems(first: 100) {
            nodes {
              title variantTitle sku quantity
              originalUnitPriceSet { shopMoney { amount } }
              originalTotalSet { shopMoney { amount } }
              image { url }
              product { id }
            }
          }
          fulfillments(first: 10) { status createdAt trackingInfo(first: 3) { company number url } }
          refunds(first: 10) { createdAt note totalRefundedSet { shopMoney { amount } } }
        }
      }`,
      { id },
    );
    const o = data.order as Json | null;
    if (!o) return null;
    const c = o.customer as Json | null;
    return {
      ...orderRow(o),
      financialStatus: o.displayFinancialStatus ?? '',
      fulfillmentStatus: o.displayFulfillmentStatus ?? '',
      cancelReason: o.cancelledAt ? (o.cancelReason ?? 'OTHER') : null,
      note: o.note ?? '',
      tags: o.tags ?? [],
      lines: (o.lineItems?.nodes ?? []).map((li: Json) => ({
        title: li.title,
        variant: li.variantTitle ?? '',
        sku: li.sku ?? '',
        quantity: li.quantity ?? 0,
        unitPrice: money(li.originalUnitPriceSet),
        total: money(li.originalTotalSet),
        imageUrl: li.image?.url ?? null,
        productId: li.product?.id ?? null,
      })),
      money: {
        subtotal: money(o.subtotalPriceSet),
        shipping: money(o.totalShippingPriceSet),
        discounts: money(o.totalDiscountsSet),
        tax: money(o.totalTaxSet),
        refunded: money(o.totalRefundedSet),
        total: money(o.currentTotalPriceSet),
      },
      contact: c
        ? { email: c.defaultEmailAddress?.emailAddress ?? '', phone: c.defaultPhoneNumber?.phoneNumber ?? '', orders: Number(c.numberOfOrders ?? 0) }
        : null,
      shippingAddress: address(o.shippingAddress),
      shipments: (o.fulfillments ?? []).map((f: Json) => {
        const t = (f.trackingInfo ?? [])[0] ?? {};
        return { status: f.status ?? '', createdAt: f.createdAt, company: t.company ?? '', number: t.number ?? '', url: t.url ?? '' };
      }),
      refunds: (o.refunds ?? []).map((r: Json) => ({ createdAt: r.createdAt, amount: money(r.totalRefundedSet), note: r.note ?? '' })),
    };
  }

  async listCustomers(search: string, after: string | null): Promise<Page<CustomerSummary>> {
    const data: Json = await this.client.request(
      `query AdminCustomers($q: String, $after: String) {
        customers(first: ${PAGE}, after: $after, query: $q, sortKey: UPDATED_AT, reverse: true) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id displayName createdAt numberOfOrders
            amountSpent { amount }
            defaultEmailAddress { emailAddress }
            defaultPhoneNumber { phoneNumber }
            defaultAddress { city }
            lastOrder { createdAt }
          }
        }
      }`,
      { q: search || null, after },
    );
    return {
      items: (data.customers.nodes as Json[]).map(customerRow),
      next: data.customers.pageInfo.hasNextPage ? data.customers.pageInfo.endCursor : null,
    };
  }

  async getCustomer(id: string): Promise<CustomerDetail | null> {
    const data: Json = await this.client.request(
      `query AdminCustomer($id: ID!) {
        customer(id: $id) {
          id displayName createdAt numberOfOrders note tags
          amountSpent { amount }
          defaultEmailAddress { emailAddress }
          defaultPhoneNumber { phoneNumber }
          defaultAddress { name address1 address2 city province zip country phone }
          lastOrder { createdAt }
          orders(first: 20, sortKey: CREATED_AT, reverse: true) { nodes { ${ORDER_ROW} } }
        }
      }`,
      { id },
    );
    const c = data.customer as Json | null;
    if (!c) return null;
    return {
      ...customerRow(c),
      note: c.note ?? '',
      tags: c.tags ?? [],
      address: address(c.defaultAddress),
      recentOrders: (c.orders?.nodes ?? []).map(orderRow),
    };
  }
}

function customerRow(c: Json): CustomerSummary {
  return {
    id: c.id,
    name: c.displayName || 'Customer',
    email: c.defaultEmailAddress?.emailAddress ?? '',
    phone: c.defaultPhoneNumber?.phoneNumber ?? '',
    city: c.defaultAddress?.city ?? '',
    orders: Number(c.numberOfOrders ?? 0),
    spent: Number(c.amountSpent?.amount ?? 0),
    createdAt: c.createdAt,
    lastOrderAt: c.lastOrder?.createdAt ?? null,
  };
}

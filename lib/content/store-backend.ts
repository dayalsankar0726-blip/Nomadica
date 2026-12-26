// lib/content/store-backend.ts
//
// Where the admin's Orders and Customers pages read from: the real Shopify store, or in local
// demo mode made-up orders and people. Read-only.
import { getAdminClient } from '@/lib/shopify/admin';
import { ShopifyStoreAdmin } from '@/lib/shopify/store-admin';
import { isDemo } from './demo';
import {
  ORDER_FILTERS,
  type CustomerDetail, type CustomerSummary, type OrderDetail, type OrderFilter, type OrderSummary, type Page,
} from './store';

export interface StoreBackend {
  mode: 'shopify' | 'demo';
  listOrders(term: string, filter: OrderFilter, after: string | null): Promise<Page<OrderSummary>>;
  getOrder(id: string): Promise<OrderDetail | null>;
  listCustomers(term: string, after: string | null): Promise<Page<CustomerSummary>>;
  getCustomer(id: string): Promise<CustomerDetail | null>;
}

export async function storeBackend(): Promise<StoreBackend | null> {
  if (await isDemo()) {
    const { demoStore } = await import('./demo-store');
    return { mode: 'demo', ...demoStore };
  }
  const client = getAdminClient();
  if (!client) return null;
  const shopify = new ShopifyStoreAdmin(client);
  return {
    mode: 'shopify',
    listOrders: (term, filter, after) => shopify.listOrders([ORDER_FILTERS[filter].query, term].filter(Boolean).join(' '), after),
    getOrder: (id) => shopify.getOrder(id),
    listCustomers: (term, after) => shopify.listCustomers(term, after),
    getCustomer: (id) => shopify.getCustomer(id),
  };
}

/** A plain-words reason for a failed Shopify read, without leaking any data. */
export function storeError(err: unknown, what: 'orders' | 'customers'): string {
  const msg = err instanceof Error ? err.message : '';
  if (/access denied|ACCESS_DENIED|not approved to access|protected customer data/i.test(msg)) {
    return what === 'customers'
      ? 'The Shopify app doesn’t have permission to read customers yet. In the app’s settings, add the read_customers access and turn on protected customer data (name, email, phone, address), then reinstall the app.'
      : 'The Shopify app doesn’t have permission to read orders yet. In the app’s settings, add the read_orders access, then reinstall the app.';
  }
  return `Couldn’t load the ${what} from Shopify just now. Reload the page to try again.`;
}

/** The store's handle for admin.shopify.com links ("nomadica" from nomadica.myshopify.com), or null. */
export function shopHandle(): string | null {
  const raw = process.env.SHOPIFY_ADMIN_SHOP || process.env.SHOPIFY_APP_URL || '';
  const m = raw.replace(/^https?:\/\//, '').match(/^([a-z0-9][a-z0-9-]*)\.myshopify\.com/i);
  return m ? m[1].toLowerCase() : null;
}

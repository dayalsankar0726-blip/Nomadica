// lib/content/collections-backend.ts
//
// Where the admin's Collections pages read and write: the real Shopify store (Admin API), or
// in local demo mode a pretend store kept in memory, so testing never changes Shopify.
import { getAdminClient } from '@/lib/shopify/admin';
import { ShopifyCollectionsAdmin } from '@/lib/shopify/collections-admin';
import type { AdminCollection, AdminCollectionSummary, AdminProduct, CollectionInput } from './collections';
import { isDemo } from './demo';

export interface CollectionsBackend {
  /** "shopify" writes to the real store; "demo" only to this computer's memory. */
  mode: 'shopify' | 'demo';
  list(): Promise<AdminCollectionSummary[]>;
  get(id: string): Promise<AdminCollection | null>;
  searchProducts(term: string): Promise<AdminProduct[]>;
  create(input: CollectionInput): Promise<{ id: string } | { error: string }>;
  update(before: AdminCollection, input: CollectionInput): Promise<{ ok: true } | { error: string }>;
  setPublished(id: string, published: boolean): Promise<{ ok: true } | { error: string }>;
  remove(id: string): Promise<{ ok: true } | { error: string }>;
}

/** The backend for this request, or null when the Shopify admin token isn't set up. */
export async function collectionsBackend(): Promise<CollectionsBackend | null> {
  if (await isDemo()) {
    const { demoCollections } = await import('./demo-collections');
    return demoCollections;
  }
  const client = getAdminClient();
  if (!client) return null;
  const shopify = new ShopifyCollectionsAdmin(client);
  return {
    mode: 'shopify',
    list: () => shopify.list(),
    get: (id) => shopify.get(id),
    searchProducts: (term) => shopify.searchProducts(term),
    create: (input) => shopify.create(input),
    update: (before, input) => shopify.update(before, input),
    setPublished: (id, published) => shopify.setPublished(id, published),
    remove: (id) => shopify.remove(id),
  };
}

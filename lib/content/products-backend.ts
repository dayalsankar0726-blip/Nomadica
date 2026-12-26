// lib/content/products-backend.ts
//
// Where the admin's Products pages read and write: the real Shopify store (Admin API), or in
// local demo mode a pretend store in memory, so testing never changes Shopify.
import { getAdminClient } from '@/lib/shopify/admin';
import { ShopifyProductsAdmin } from '@/lib/shopify/products-admin';
import type { AdminProductDetail, AdminProductSummary, ProductInput } from './products';
import type { InventoryItem, StockChange, StockRow } from './inventory';
import { isDemo } from './demo';

export interface ProductsBackend {
  mode: 'shopify' | 'demo';
  list(term: string): Promise<AdminProductSummary[]>;
  get(id: string): Promise<AdminProductDetail | null>;
  save(before: AdminProductDetail | null, input: ProductInput): Promise<{ id: string; warning?: string } | { error: string }>;
  setPublished(id: string, published: boolean): Promise<{ ok: true } | { error: string }>;
  remove(id: string): Promise<{ ok: true } | { error: string }>;
  /** The ids of the collections each product is in. */
  collectionsOf(ids: string[]): Promise<Record<string, string[]>>;
  /** Every product with its total stock, for the Inventory page. */
  inventory(): Promise<{ items: InventoryItem[]; more: boolean }>;
  /** One product's stock, size by size; null when the product is gone. */
  stock(id: string): Promise<StockRow[] | null>;
  setStock(changes: StockChange[]): Promise<{ ok: true } | { error: string }>;
}

/** The backend for this request, or null when the Shopify admin token isn't set up. */
export async function productsBackend(): Promise<ProductsBackend | null> {
  if (await isDemo()) {
    const { demoProducts } = await import('./demo-products');
    return demoProducts;
  }
  const client = getAdminClient();
  if (!client) return null;
  const shopify = new ShopifyProductsAdmin(client);
  return {
    mode: 'shopify',
    list: (term) => shopify.list(term),
    get: (id) => shopify.get(id),
    save: (before, input) => shopify.save(before, input),
    setPublished: (id, published) => shopify.setPublished(id, published),
    remove: (id) => shopify.remove(id),
    collectionsOf: (ids) => shopify.collectionsOf(ids),
    inventory: () => shopify.inventory(),
    stock: (id) => shopify.stock(id),
    setStock: (changes) => shopify.setStock(changes),
  };
}

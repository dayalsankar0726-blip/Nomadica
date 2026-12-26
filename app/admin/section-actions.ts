'use server';
// Every product in the store, for the home page "Products" section editor.
import { adminForAction } from '@/lib/content/auth';
import { toPickable, type PickableProduct } from '@/lib/content/pickable';
import { productsBackend } from '@/lib/content/products-backend';

type Result = { ok: true; products: PickableProduct[]; more: boolean } | { ok: false; error: string };

export async function listPickableProducts(): Promise<Result> {
  const admin = await adminForAction();
  if ('error' in admin) return { ok: false, error: admin.error };
  const backend = await productsBackend();
  if (!backend) return { ok: false, error: 'Shopify isn’t connected yet, so products can’t be listed.' };
  try {
    const { items, more } = await backend.inventory();
    return { ok: true, products: items.map(toPickable), more };
  } catch (err) {
    console.error('Could not list products:', err);
    return { ok: false, error: 'Couldn’t load products from Shopify. Reload the page to try again.' };
  }
}

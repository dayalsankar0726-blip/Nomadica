'use server';
// Product lookups for the home page "Products" section editor: search the store to pick
// products, and show the ones already picked (with their current name, photo and price).
import { adminForAction } from '@/lib/content/auth';
import { productsBackend } from '@/lib/content/products-backend';

export type PickableProduct = {
  id: string;
  title: string;
  imageUrl: string | null;
  price: string;
  /** False when the product is a draft or hidden: the website skips it. */
  live: boolean;
};

type Result = { ok: true; products: PickableProduct[] } | { ok: false; error: string };

const NO_SHOPIFY = 'Shopify isn’t connected yet, so products can’t be listed.';
const isGid = (v: unknown): v is string => typeof v === 'string' && /^gid:\/\/shopify\/Product\/\d{1,20}$/.test(v);

/** Products whose name matches `term` (all products when empty), newest first, at most 30. */
export async function searchPickableProducts(term: string): Promise<Result> {
  const admin = await adminForAction();
  if ('error' in admin) return { ok: false, error: admin.error };
  const backend = await productsBackend();
  if (!backend) return { ok: false, error: NO_SHOPIFY };
  try {
    const list = await backend.list(String(term ?? '').trim().slice(0, 80));
    return {
      ok: true,
      products: list.slice(0, 30).map((p) => ({
        id: p.id,
        title: p.title,
        imageUrl: p.imageUrl,
        price: p.minPrice,
        live: p.status === 'ACTIVE' && p.published,
      })),
    };
  } catch (err) {
    console.error('Could not search products:', err);
    return { ok: false, error: 'Couldn’t load products from Shopify. Try again.' };
  }
}

/** The picked products, in the given order. Ones deleted from the store come back as null. */
export async function pickedProducts(ids: string[]): Promise<{ ok: true; products: (PickableProduct | null)[] } | { ok: false; error: string }> {
  const admin = await adminForAction();
  if ('error' in admin) return { ok: false, error: admin.error };
  const backend = await productsBackend();
  if (!backend) return { ok: false, error: NO_SHOPIFY };
  const wanted = (Array.isArray(ids) ? ids : []).filter(isGid).slice(0, 24);
  try {
    const found = await Promise.all(wanted.map((id) => backend.get(id).catch(() => null)));
    return {
      ok: true,
      products: found.map((p) => {
        if (!p) return null;
        const prices = p.variants.map((v) => Number(v.price)).filter((n) => Number.isFinite(n));
        return {
          id: p.id,
          title: p.title,
          imageUrl: p.images[0]?.url ?? null,
          price: prices.length ? String(Math.min(...prices)) : '',
          live: p.status === 'ACTIVE' && p.published,
        };
      }),
    };
  } catch (err) {
    console.error('Could not load picked products:', err);
    return { ok: false, error: 'Couldn’t load the picked products. Try again.' };
  }
}

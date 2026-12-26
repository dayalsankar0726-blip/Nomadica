'use server';
// The Inventory page: a product's stock size by size, saving new numbers, and what the
// website does with sold-out products.
import { updateTag } from 'next/cache';
import { adminForAction } from '@/lib/content/auth';
import { STOCK_CHANGES, stockLocked, type StockRow } from '@/lib/content/inventory';
import { isProductGid } from '@/lib/content/products';
import { productsBackend } from '@/lib/content/products-backend';
import { SETTINGS_TAG, SITE_SETTINGS_SCHEMA } from '@/lib/settings/site-settings';
import { changeSiteSettings } from '@/lib/settings/server';

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (error: string) => ({ ok: false as const, error });
const NO_SHOPIFY = 'The Shopify connection isn’t set up yet (the Shopify app’s Client ID and secret are missing).';
const GONE = 'This product no longer exists in Shopify. Reload the page.';

function shopifyFailure(err: unknown, what: string) {
  console.error(`Inventory: ${what} failed:`, err);
  return fail(
    /access denied|ACCESS_DENIED|scope/i.test(err instanceof Error ? err.message : '')
      ? 'Shopify refused: the dashboard app needs the read_inventory, write_inventory and read_locations access (see Settings).'
      : 'Shopify didn’t answer. Try again in a minute.',
  );
}

export async function loadStock(productId: string): Promise<Result<{ rows: StockRow[] }>> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  if (!isProductGid(productId)) return fail('Unknown product');
  const backend = await productsBackend();
  if (!backend) return fail(NO_SHOPIFY);
  try {
    const rows = await backend.stock(productId);
    return rows ? { ok: true, rows } : fail(GONE);
  } catch (err) {
    return shopifyFailure(err, 'loading stock');
  }
}

export async function saveStock(productId: string, input: unknown): Promise<Result> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  if (!isProductGid(productId)) return fail('Unknown product');
  const parsed = STOCK_CHANGES.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Check the numbers and try again.');
  const backend = await productsBackend();
  if (!backend) return fail(NO_SHOPIFY);
  try {
    // Only this product's own, countable sizes can be changed.
    const rows = await backend.stock(productId);
    if (!rows) return fail(GONE);
    const editable = new Set(rows.filter((r) => !stockLocked(r)).map((r) => r.inventoryItemId));
    if (parsed.data.some((c) => !editable.has(c.inventoryItemId))) return fail('One of these sizes can’t be changed here. Reload the page.');
    const r = await backend.setStock(parsed.data);
    return 'error' in r ? fail(r.error) : { ok: true };
  } catch (err) {
    return shopifyFailure(err, 'saving stock');
  }
}

/** Show sold-out products with a label, or leave them out of the website's lists. */
export async function saveSoldOutDisplay(value: unknown): Promise<Result> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  const parsed = SITE_SETTINGS_SCHEMA.shape.stock.safeParse({ soldOut: value });
  if (!parsed.success) return fail('Choose one of the two options.');
  try {
    await changeSiteSettings((current) => ({ ...current, stock: parsed.data }));
  } catch (err) {
    console.error('Could not save the sold-out choice:', err);
    return fail('Could not save to Shopify. Check the connection and try again.');
  }
  updateTag(SETTINGS_TAG);
  return { ok: true };
}

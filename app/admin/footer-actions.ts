'use server';
// Saving the footer links. They're kept in Shopify's Navigation menu "footer", so they can also
// be edited in Shopify admin. The header menu is fixed (lib/content/default-menus.ts).
import { updateTag } from 'next/cache';
import { adminForAction } from '@/lib/content/auth';
import { FOOTER_SCHEMA, MENUS_TAG, friendlyShopifyError, writeFooter } from '@/lib/shopify/menus';

export type FooterResult = { ok: true } | { ok: false; error: string; problems?: string[] };

export async function saveFooterLinks(input: unknown): Promise<FooterResult> {
  const admin = await adminForAction();
  if ('error' in admin) return { ok: false, error: admin.error };
  const parsed = FOOTER_SCHEMA.safeParse(input);
  if (!parsed.success) {
    const problems = [...new Set(parsed.error.issues.map((i) => i.message))];
    return { ok: false, error: `Fix ${problems.length} thing${problems.length === 1 ? '' : 's'} before saving.`, problems };
  }
  try {
    await writeFooter(parsed.data);
  } catch (err) {
    console.error('Could not save the footer links:', err);
    return { ok: false, error: friendlyShopifyError(err) };
  }
  updateTag(MENUS_TAG);
  return { ok: true };
}

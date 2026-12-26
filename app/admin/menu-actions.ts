'use server';
// Saving the header menu and footer links. They're kept in Shopify's Navigation menus
// ("main-menu" and "footer"), so they can also be edited in Shopify admin.
import { updateTag } from 'next/cache';
import { adminForAction } from '@/lib/content/auth';
import { MENUS_TAG, SITE_MENUS_SCHEMA, friendlyShopifyError, writeSiteMenus } from '@/lib/shopify/menus';

export type MenusResult = { ok: true } | { ok: false; error: string; problems?: string[] };

export async function saveSiteMenus(input: unknown): Promise<MenusResult> {
  const admin = await adminForAction();
  if ('error' in admin) return { ok: false, error: admin.error };
  const parsed = SITE_MENUS_SCHEMA.safeParse(input);
  if (!parsed.success) {
    const problems = [...new Set(parsed.error.issues.map((i) => i.message))];
    return { ok: false, error: `Fix ${problems.length} thing${problems.length === 1 ? '' : 's'} before saving.`, problems };
  }
  try {
    await writeSiteMenus(parsed.data);
  } catch (err) {
    console.error('Could not save the menus:', err);
    return { ok: false, error: friendlyShopifyError(err) };
  }
  updateTag(MENUS_TAG);
  return { ok: true };
}

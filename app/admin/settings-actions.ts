'use server';
// Saving the "Website details" (contact, shop rules, collection order). Owners only: these
// change prices (shipping fee, free-shipping amount) and legal details on every page.
import { updateTag } from 'next/cache';
import { adminForAction } from '@/lib/content/auth';
import { SETTINGS_TAG, SITE_SETTINGS_SCHEMA } from '@/lib/settings/site-settings';
import { changeSiteSettings } from '@/lib/settings/server';

export type SettingsResult = { ok: true } | { ok: false; error: string; problems?: string[] };

export async function saveSiteSettings(input: unknown): Promise<SettingsResult> {
  const admin = await adminForAction('owner');
  if ('error' in admin) return { ok: false, error: admin.error };
  // The sold-out choice is set on the Inventory page (saveSoldOutDisplay), so it isn't in this form.
  const parsed = SITE_SETTINGS_SCHEMA.omit({ stock: true }).safeParse(input);
  if (!parsed.success) {
    const problems = [...new Set(parsed.error.issues.map((i) => i.message))];
    return { ok: false, error: `Fix ${problems.length} thing${problems.length === 1 ? '' : 's'} before saving.`, problems };
  }
  try {
    await changeSiteSettings((current) => ({ ...current, ...parsed.data }));
  } catch (err) {
    console.error('Could not save website details:', err);
    const msg = err instanceof Error ? err.message : '';
    return {
      ok: false,
      error: /access|scope|permission/i.test(msg)
        ? 'Shopify refused: the dashboard app needs the write_content permission.'
        : 'Could not save to Shopify. Check the connection and try again.',
    };
  }
  updateTag(SETTINGS_TAG);
  return { ok: true };
}

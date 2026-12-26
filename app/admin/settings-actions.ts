'use server';
// Saving the "Website details" (contact, shop rules, payments, collection order). Owners only:
// these change prices, how people can pay and legal details on every page. Logos, the
// announcement bar and page banners (saveAppearance) are content, so editors can save them too.
import { updateTag } from 'next/cache';
import { adminForAction, type AdminRole } from '@/lib/content/auth';
import { SETTINGS_TAG, SITE_SETTINGS_SCHEMA } from '@/lib/settings/site-settings';
import { changeSiteSettings } from '@/lib/settings/server';

export type SettingsResult = { ok: true } | { ok: false; error: string; problems?: string[] };

const DETAILS = SITE_SETTINGS_SCHEMA.pick({ contact: true, rules: true, payments: true, collectionOrder: true });
const APPEARANCE = SITE_SETTINGS_SCHEMA.pick({ brand: true, announcement: true, texts: true, banners: true });

export async function saveSiteSettings(input: unknown): Promise<SettingsResult> {
  return save('owner', DETAILS, input);
}

export async function saveAppearance(input: unknown): Promise<SettingsResult> {
  return save('editor', APPEARANCE, input);
}

/** Checks the admin and the form, then changes only that form's part of the settings. */
async function save(role: AdminRole, schema: typeof DETAILS | typeof APPEARANCE, input: unknown): Promise<SettingsResult> {
  const admin = await adminForAction(role);
  if ('error' in admin) return { ok: false, error: admin.error };
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const problems = [...new Set(parsed.error.issues.map((i) => i.message))];
    return { ok: false, error: `Fix ${problems.length} thing${problems.length === 1 ? '' : 's'} before saving.`, problems };
  }
  try {
    await changeSiteSettings((current) => ({ ...current, ...parsed.data }));
  } catch (err) {
    console.error('Could not save website settings:', err);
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

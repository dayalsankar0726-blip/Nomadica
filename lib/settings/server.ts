// lib/settings/server.ts
//
// Reads and saves the "Website details" (see site-settings.ts). Server only.
//
// Where they live:
//  - With the Shopify Admin keys: a shop metafield in Shopify (nomadica.site_settings).
//    Reads are cached under SETTINGS_TAG; saving expires the tag so the site updates at once.
//  - On a developer's computer without the keys (`next dev`): in this server's memory, shared
//    by the demo dashboard and the website, so a demo edit shows on the site straight away.
//  - Otherwise, or if Shopify can't be reached: the built-in defaults. The site never breaks.
import { cache } from 'react';
import { getAdminClient } from '@/lib/shopify/admin';
import { isDemo } from '@/lib/content/demo';
import {
  DEFAULT_SITE_SETTINGS, SETTINGS_KEY, SETTINGS_NAMESPACE, SETTINGS_TAG,
  mergeSiteSettings, policyInfo, siteInfo,
  type PolicyInfo, type SiteInfo, type SiteSettings,
} from './site-settings';

const g = globalThis as unknown as { __nomadicaDemoSettings?: SiteSettings };

/** Development without Shopify Admin keys: settings live in memory. */
export function settingsInMemory(): boolean {
  return process.env.NODE_ENV !== 'production' && !getAdminClient();
}

const READ = `query SiteSettings($namespace: String!, $key: String!) {
  shop { id metafield(namespace: $namespace, key: $key) { value } }
}`;

const WRITE = `mutation SaveSiteSettings($metafields: [MetafieldsSetInput!]!) {
  metafieldsSet(metafields: $metafields) { metafields { id } userErrors { field message } }
}`;

type ReadResult = { shop?: { id: string; metafield: { value: string } | null } };

/** The current settings: saved values over the defaults. Cached per request and by tag. */
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  if (settingsInMemory()) return g.__nomadicaDemoSettings ?? DEFAULT_SITE_SETTINGS;
  const client = getAdminClient();
  if (!client) return DEFAULT_SITE_SETTINGS;
  try {
    const data = await client.request<ReadResult>(
      READ,
      { namespace: SETTINGS_NAMESPACE, key: SETTINGS_KEY },
      'admin',
      { next: { tags: [SETTINGS_TAG], revalidate: 3600 } },
    );
    const raw = data?.shop?.metafield?.value;
    return raw ? mergeSiteSettings(JSON.parse(raw)) : DEFAULT_SITE_SETTINGS;
  } catch (err) {
    console.error('Failed to load website details; using the defaults:', err);
    return DEFAULT_SITE_SETTINGS;
  }
});

/** SITE / POLICY shaped values for pages and server code. */
export async function getSiteInfo(): Promise<{ site: SiteInfo; policy: PolicyInfo; settings: SiteSettings }> {
  const settings = await getSiteSettings();
  return { site: siteInfo(settings), policy: policyInfo(settings), settings };
}

/** What the dashboard shows: in demo mode always the in-memory copy, never the real store. */
export async function getSiteSettingsForAdmin(): Promise<SiteSettings> {
  if (await isDemo()) return g.__nomadicaDemoSettings ?? DEFAULT_SITE_SETTINGS;
  return getSiteSettings();
}

/**
 * Changes the settings: `change` gets what is saved right now (never a cached copy or the
 * fallback defaults) and returns what to save, so two screens can't undo each other's part.
 * Throws when Shopify can't be read or refuses. The caller checks the admin and expires SETTINGS_TAG.
 */
export async function changeSiteSettings(change: (current: SiteSettings) => SiteSettings): Promise<void> {
  // Demo mode never writes to the real store, even when the Shopify keys are set.
  if (settingsInMemory() || (await isDemo())) {
    g.__nomadicaDemoSettings = structuredClone(change(g.__nomadicaDemoSettings ?? DEFAULT_SITE_SETTINGS));
    return;
  }
  const client = getAdminClient();
  if (!client) throw new Error('Shopify is not connected');
  const shop = await client.request<ReadResult>(READ, { namespace: SETTINGS_NAMESPACE, key: SETTINGS_KEY }, 'admin', { cache: 'no-store' });
  const ownerId = shop?.shop?.id;
  if (!ownerId) throw new Error('Could not find the Shopify store');
  const raw = shop.shop?.metafield?.value;
  const settings = change(raw ? mergeSiteSettings(JSON.parse(raw)) : DEFAULT_SITE_SETTINGS);
  const res = await client.request<{ metafieldsSet: { userErrors: { message: string }[] } }>(WRITE, {
    metafields: [{ ownerId, namespace: SETTINGS_NAMESPACE, key: SETTINGS_KEY, type: 'json', value: JSON.stringify(settings) }],
  });
  const errors = res?.metafieldsSet?.userErrors ?? [];
  if (errors.length) throw new Error(errors.map((e) => e.message).join('; '));
}

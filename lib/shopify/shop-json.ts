// lib/shopify/shop-json.ts
//
// One JSON value kept on the shop itself (a metafield in the "nomadica" namespace). Website
// details and size charts each have their own key. Server only.
import type { ShopifyAdminClient } from './client';
import { SETTINGS_NAMESPACE } from '@/lib/settings/site-settings';

const READ = `query ShopJson($namespace: String!, $key: String!) {
  shop { id metafield(namespace: $namespace, key: $key) { value } }
}`;

const WRITE = `mutation SaveShopJson($metafields: [MetafieldsSetInput!]!) {
  metafieldsSet(metafields: $metafields) { metafields { id } userErrors { field message } }
}`;

type ReadResult = { shop?: { id: string; metafield: { value: string } | null } };

/** The saved value, cached under `tag`; null when nothing is saved yet. Throws when Shopify can't be read. */
export async function readShopJson(client: ShopifyAdminClient, key: string, tag: string): Promise<unknown> {
  const data = await client.request<ReadResult>(READ, { namespace: SETTINGS_NAMESPACE, key }, 'admin', { next: { tags: [tag], revalidate: 3600 } });
  const raw = data?.shop?.metafield?.value;
  return raw ? JSON.parse(raw) : null;
}

/** Changes the value: `change` gets what is saved right now, never a cached copy. Throws when Shopify refuses. */
export async function changeShopJson(client: ShopifyAdminClient, key: string, change: (current: unknown) => unknown): Promise<void> {
  const data = await client.request<ReadResult>(READ, { namespace: SETTINGS_NAMESPACE, key }, 'admin', { cache: 'no-store' });
  const ownerId = data?.shop?.id;
  if (!ownerId) throw new Error('Could not find the Shopify store');
  const raw = data.shop?.metafield?.value;
  const value = JSON.stringify(change(raw ? JSON.parse(raw) : null));
  const res = await client.request<{ metafieldsSet: { userErrors: { message: string }[] } }>(WRITE, {
    metafields: [{ ownerId, namespace: SETTINGS_NAMESPACE, key, type: 'json', value }],
  });
  const errors = res?.metafieldsSet?.userErrors ?? [];
  if (errors.length) throw new Error(errors.map((e) => e.message).join('; '));
}

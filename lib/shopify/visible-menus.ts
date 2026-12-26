// lib/shopify/visible-menus.ts
//
// The menus without links to collections that are hidden (or deleted) in the dashboard, so
// customers never land on "Collection not found" from the header or footer. The link stays in
// the dashboard's Menus page and returns when the collection is shown again. Server only.
import { cache } from 'react';
import type { SiteMenuItem, SiteMenus } from '@/lib/content/default-menus';
import { sampleCollectionNodes } from '@/lib/content/demo-catalog';
import { shopListOf } from '@/lib/content/shop-lists';
import { catalogSamplesAllowed } from '@/lib/devMocks';
import { getEnvironment } from '@/utils/env';
import { ShopifyStorefrontClient } from './client';
import { getSiteMenus } from './menus';

export const COLLECTIONS_TAG = 'content:collections';

const QUERY = `query VisibleCollections { collections(first: 250) { nodes { handle } pageInfo { hasNextPage } } }`;
const TIMEOUT_MS = 3000;

type Result = { collections?: { nodes: { handle: string }[]; pageInfo: { hasNextPage: boolean } } };

/** Handles customers can open, or null when unknown (then every link is kept). */
async function visibleHandles(): Promise<Set<string> | null> {
  const shopUrl = getEnvironment().shopUrl;
  const token = process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim();
  if (!shopUrl || !token) return catalogSamplesAllowed() ? new Set(sampleCollectionNodes().map((c) => c.handle)) : null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const request = new ShopifyStorefrontClient(shopUrl, token)
      .request<Result>(QUERY, {}, 'storefront', { next: { tags: [COLLECTIONS_TAG], revalidate: 60 } });
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Collections request timed out')), TIMEOUT_MS); });
    const found = (await Promise.race([request, timeout]))?.collections;
    return found && !found.pageInfo.hasNextPage ? new Set(found.nodes.map((c) => c.handle)) : null;
  } catch (err) {
    console.error('Could not check which collections are visible; keeping every menu link:', err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Leaves out links to collections not in `visible`, and dropdowns or columns left empty by that. */
export function withoutHiddenCollections(menus: SiteMenus, visible: Set<string> | null): SiteMenus {
  if (!visible) return menus;
  const opens = (url: string) => {
    const handle = /^\/collections\/([^/?#]+)/.exec(url)?.[1];
    if (!handle) return true;
    let name = handle;
    try { name = decodeURIComponent(handle); } catch { /* keep it as written */ }
    return visible.has(name) || shopListOf(name) !== null;
  };
  const header: SiteMenuItem[] = [];
  for (const item of menus.header) {
    const items = item.items.filter((i) => opens(i.url));
    if (opens(item.url)) header.push({ ...item, items });
    else if (items.length) header.push({ ...item, url: items[0].url, items });
  }
  const footer = menus.footer.map((c) => ({ ...c, items: c.items.filter((i) => opens(i.url)) })).filter((c) => c.items.length > 0);
  return { header, footer };
}

/** The menus the website shows. Never throws. */
export const getVisibleMenus = cache(async (): Promise<SiteMenus> => {
  const [menus, visible] = await Promise.all([getSiteMenus(), visibleHandles()]);
  return withoutHiddenCollections(menus, visible);
});

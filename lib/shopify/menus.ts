// lib/shopify/menus.ts
//
// The header menu and footer links, kept in Shopify's own Navigation menus so the dashboard
// (and Shopify admin > Online Store > Navigation) controls them. Server only.
//
//  - "main-menu": the header. Top items; an item with links under it is a dropdown.
//  - "footer":    the footer. Top items are column titles; the links under them are the column.
//
// Where they live, exactly like the Website details (lib/settings/server.ts):
//  - With the Shopify Admin keys: in Shopify. Reads are cached under MENUS_TAG; saving expires it.
//  - On a developer's computer without the keys (`next dev`): in this server's memory, shared by
//    the demo dashboard and the website, so a demo edit shows on the site straight away.
//  - Otherwise, or if Shopify can't be reached / the menu isn't set up: the built-in menus.
import { cache } from 'react';
import { z } from 'zod';
import { getAdminClient } from '@/lib/shopify/admin';
import { isDemo } from '@/lib/content/demo';
import { isSafeHref, isSitePath } from '@/lib/content/links';
import { SITE } from '@/lib/site';
import { DEFAULT_MENUS, MENU_LIMITS, type SiteMenuItem, type SiteMenus } from '@/lib/content/default-menus';

export type { SiteMenuItem, SiteMenus } from '@/lib/content/default-menus';

export const MENUS_TAG = 'content:menus';
export const HEADER_HANDLE = 'main-menu';
export const FOOTER_HANDLE = 'footer';

const g = globalThis as unknown as { __nomadicaDemoMenus?: SiteMenus };

/** Development without Shopify Admin keys: menus live in memory. */
export function menusInMemory(): boolean {
  return process.env.NODE_ENV !== 'production' && !getAdminClient();
}

// ---------------------------------------------------------------------------------------------
// Turning Shopify links into links on this website
// ---------------------------------------------------------------------------------------------

/** Shopify pages that have their own page here, under a different address. */
const PAGE_PATHS: Record<string, string> = {
  about: '/brand/about',
  'about-us': '/brand/about',
  sustainability: '/brand/sustainability',
  faq: '/support/faq',
  faqs: '/support/faq',
  contact: '/support/contact',
  'contact-us': '/support/contact',
};

const POLICY_PATHS: Record<string, string> = {
  'privacy-policy': '/support/privacy-policy',
  'refund-policy': '/support/return-policy',
  'shipping-policy': '/support/shipping-policy',
  'terms-of-service': '/support/terms',
};

/** Maps a Shopify storefront path ("/blogs/news/x", "/pages/about") to this site's path. */
export function mapShopifyPath(path: string): string {
  const q = path.search(/[?#]/);
  const pathname = (q === -1 ? path : path.slice(0, q)).replace(/\/+$/, '') || '/';
  const rest = q === -1 ? '' : path.slice(q);
  const parts = pathname.split('/').filter(Boolean).map((p) => decodeURIComponentSafe(p));
  const [first, second, third, fourth] = parts;

  switch (first) {
    case undefined:
      return '/' + rest;
    case 'collections':
      if (!second) return '/shop/collections';
      if (second === 'all') return third === 'products' && fourth ? `/products/${fourth}` : '/shop' + rest;
      if (third === 'products' && fourth) return `/products/${fourth}`;
      return `/collections/${second}` + rest;
    case 'products':
      return second ? `/products/${second}` + rest : '/shop';
    case 'blogs':
      // /blogs/news, /blogs/news/tagged/x → the Journal; /blogs/news/article → that article.
      return third && third !== 'tagged' ? `/journal/${third}` : '/journal';
    case 'pages':
      return (second && PAGE_PATHS[second]) || pathname + rest;
    case 'policies':
      return (second && POLICY_PATHS[second]) || '/support';
    case 'search':
      return '/shop/search' + rest;
    default:
      return pathname + rest;
  }
}

function decodeURIComponentSafe(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, '');

/**
 * A Shopify menu link as a link on this site. Shopify gives full links on the store's own
 * domains ("https://shop.myshopify.com/collections/x") for collections, products, pages and so
 * on; those become paths here. Links to other websites stay as they are if they're https.
 * Returns null for anything unsafe or unusable.
 */
export function toSiteHref(url: string | null | undefined, ownHosts: string[] = []): string | null {
  const v = (url ?? '').trim();
  if (!v) return null;
  if (v.startsWith('/')) {
    if (!isSitePath(v)) return null;
    const mapped = mapShopifyPath(v);
    return isSafeHref(mapped) ? mapped : null;
  }
  let parsed: URL;
  try {
    parsed = new URL(v);
  } catch {
    return null;
  }
  const hosts = new Set([...ownHosts, SITE.domain].filter(Boolean).map(bareHost));
  if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && hosts.has(bareHost(parsed.hostname))) {
    const mapped = mapShopifyPath(parsed.pathname + parsed.search + parsed.hash);
    return isSafeHref(mapped) ? mapped : null;
  }
  return parsed.protocol === 'https:' && isSafeHref(v) ? v : null;
}

// ---------------------------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------------------------

type ShopifyMenuItem = { id?: string; title: string; type?: string; url: string | null; items?: ShopifyMenuItem[] };
type ShopifyMenu = { id: string; handle: string; title: string; items: ShopifyMenuItem[] };
type MenusResult = {
  shop?: { myshopifyDomain?: string; primaryDomain?: { host?: string } | null };
  menus?: { nodes: ShopifyMenu[] };
};

const ITEM_FIELDS = 'id title type url resourceId';
const READ = `query SiteMenus {
  shop { myshopifyDomain primaryDomain { host } }
  menus(first: 50) {
    nodes { id handle title items { ${ITEM_FIELDS} items { ${ITEM_FIELDS} items { ${ITEM_FIELDS} } } } }
  }
}`;

/** Shopify's menu items as site links, two levels deep. Unusable links are left out. */
export function convertMenuItems(items: ShopifyMenuItem[] | undefined, ownHosts: string[], depth = 2): SiteMenuItem[] {
  const out: SiteMenuItem[] = [];
  for (const item of items ?? []) {
    const title = (item.title ?? '').trim().slice(0, MENU_LIMITS.title);
    const children = depth > 1 ? convertMenuItems(item.items, ownHosts, depth - 1) : [];
    const url = toSiteHref(item.url, ownHosts) ?? (children.length ? children[0].url : null);
    if (!title || !url) continue;
    out.push({ title, url, items: children });
  }
  return out;
}

/** Shopify's starter "Main menu" (Home, Catalog, Contact) that every new store has. */
function isShopifyStarterHeader(items: SiteMenuItem[]): boolean {
  const titles = items.map((i) => i.title.toLowerCase());
  return items.every((i) => i.items.length === 0) && titles.join('|') === 'home|catalog|contact';
}

/**
 * The header from Shopify's "main-menu", or null to use the built-in one (menu missing, empty,
 * or still Shopify's untouched starter menu).
 */
export function headerFromShopify(menu: ShopifyMenu | undefined, ownHosts: string[]): SiteMenuItem[] | null {
  if (!menu) return null;
  const items = convertMenuItems(menu.items, ownHosts);
  if (!items.length || isShopifyStarterHeader(items)) return null;
  return items;
}

/**
 * The footer columns from Shopify's "footer", or null to use the built-in ones. Columns are top
 * items with links under them; loose top-level links are gathered into a "More" column. A menu
 * with no columns at all (like Shopify's starter footer, just "Search") isn't used.
 */
export function footerFromShopify(menu: ShopifyMenu | undefined, ownHosts: string[]): SiteMenuItem[] | null {
  if (!menu) return null;
  const items = convertMenuItems(menu.items, ownHosts);
  const columns = items.filter((i) => i.items.length > 0);
  if (!columns.length) return null;
  const loose = items.filter((i) => i.items.length === 0).map((i) => ({ ...i, items: [] }));
  return loose.length ? [...columns, { title: 'More', url: loose[0].url, items: loose }] : columns;
}

async function readFromShopify(options: { fresh: boolean }): Promise<{ menus: SiteMenus; found: { header: boolean; footer: boolean } } | null> {
  const client = getAdminClient();
  if (!client) return null;
  const data = await client.request<MenusResult>(
    READ,
    {},
    'admin',
    options.fresh ? { cache: 'no-store' } : { next: { tags: [MENUS_TAG], revalidate: 3600 } },
  );
  const ownHosts = [data?.shop?.myshopifyDomain, data?.shop?.primaryDomain?.host].filter((h): h is string => Boolean(h));
  const nodes = data?.menus?.nodes ?? [];
  const header = headerFromShopify(nodes.find((m) => m.handle === HEADER_HANDLE), ownHosts);
  const footer = footerFromShopify(nodes.find((m) => m.handle === FOOTER_HANDLE), ownHosts);
  return {
    menus: { header: header ?? DEFAULT_MENUS.header, footer: footer ?? DEFAULT_MENUS.footer },
    found: { header: !!header, footer: !!footer },
  };
}

/** The menus the website shows. Never throws: any problem means the built-in menus. */
export const getSiteMenus = cache(async (): Promise<SiteMenus> => {
  if (menusInMemory()) return g.__nomadicaDemoMenus ?? DEFAULT_MENUS;
  try {
    return (await readFromShopify({ fresh: false }))?.menus ?? DEFAULT_MENUS;
  } catch (err) {
    console.error('Failed to load the menus from Shopify; using the built-in menus:', err);
    return DEFAULT_MENUS;
  }
});

export type AdminMenus = SiteMenus & {
  /** Where the dashboard's copy came from, so it can explain what the site shows today. */
  source: 'demo' | 'shopify' | 'built-in';
  /** Set when Shopify couldn't be read. */
  error?: string;
};

/** What the dashboard edits: in demo mode always the in-memory copy, never the real store. */
export async function getSiteMenusForAdmin(): Promise<AdminMenus> {
  if (menusInMemory() || (await isDemo())) return { ...(g.__nomadicaDemoMenus ?? DEFAULT_MENUS), source: 'demo' };
  try {
    const read = await readFromShopify({ fresh: true });
    if (!read) return { ...DEFAULT_MENUS, source: 'built-in' };
    return { ...read.menus, source: read.found.header || read.found.footer ? 'shopify' : 'built-in' };
  } catch (err) {
    return { ...DEFAULT_MENUS, source: 'built-in', error: friendlyShopifyError(err) };
  }
}

// ---------------------------------------------------------------------------------------------
// Checking and saving
// ---------------------------------------------------------------------------------------------

const title = z
  .string()
  .trim()
  .min(1, 'Every link needs a label.')
  .max(MENU_LIMITS.title, `Keep labels to ${MENU_LIMITS.title} characters or fewer.`);
const href = z
  .string()
  .trim()
  .min(1, 'Every link needs a page to go to.')
  .refine(isSafeHref, 'Links must be a page on this site (like /shop) or a full link starting with https://');
const tooMany = (what: string) => `Use at most ${MENU_LIMITS.items} ${what}.`;

const subLink = z.object({ title, url: href, items: z.array(z.never()).max(0).optional().default([]) });

const headerItem = z.object({
  title,
  url: href,
  items: z.array(subLink).max(MENU_LIMITS.items, tooMany('links in one dropdown')).default([]),
});

const footerColumn = z
  .object({
    title,
    url: z.string().optional(),
    items: z.array(subLink).min(1, 'Each footer column needs at least one link.').max(MENU_LIMITS.items, tooMany('links in one column')),
  })
  // A column has no link of its own on the site; Shopify needs one, so it borrows its first link.
  .transform((c) => ({ title: c.title, url: c.items[0].url, items: c.items }));

export const SITE_MENUS_SCHEMA = z.object({
  header: z.array(headerItem).min(1, 'Add at least one link to the header menu.').max(MENU_LIMITS.items, tooMany('header links')),
  footer: z.array(footerColumn).min(1, 'Add at least one footer column.').max(MENU_LIMITS.items, tooMany('footer columns')),
});

/** A plain-English reason a Shopify request failed, for the dashboard. */
export function friendlyShopifyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (/access|scope|permission|denied/i.test(msg)) {
    return 'Shopify refused: the dashboard app needs the write_online_store_navigation permission.';
  }
  if (!msg || /HTTP Error|GraphQL Error|fetch|network|not connected|could not find/i.test(msg)) {
    return 'Could not reach Shopify. Check the connection and try again.';
  }
  // Shopify checked the menu and said no (its own wording, e.g. a link it won't accept).
  return `Shopify didn't accept the menus: ${msg}`;
}

type MenuInput = { title: string; type: 'HTTP'; url: string; items: MenuInput[] };

function toShopifyItems(items: SiteMenuItem[], absolute: boolean): MenuInput[] {
  return items.map((i) => ({
    title: i.title,
    type: 'HTTP',
    url: absolute && i.url.startsWith('/') ? `https://${SITE.domain}${i.url}` : i.url,
    items: toShopifyItems(i.items, absolute),
  }));
}

type UserErrors = { field?: string[] | null; message: string }[];

const CREATE = `mutation MenuCreate($title: String!, $handle: String!, $items: [MenuItemCreateInput!]!) {
  menuCreate(title: $title, handle: $handle, items: $items) { menu { id } userErrors { field message } }
}`;
const UPDATE = `mutation MenuUpdate($id: ID!, $title: String!, $handle: String, $items: [MenuItemUpdateInput!]!) {
  menuUpdate(id: $id, title: $title, handle: $handle, items: $items) { menu { id } userErrors { field message } }
}`;

async function saveMenu(handle: string, menuTitle: string, items: SiteMenuItem[], existing: ShopifyMenu | undefined): Promise<void> {
  const client = getAdminClient();
  if (!client) throw new Error('Shopify is not connected');
  const send = async (absolute: boolean): Promise<UserErrors> => {
    const shopifyItems = toShopifyItems(items, absolute);
    if (existing) {
      const res = await client.request<{ menuUpdate?: { userErrors: UserErrors } }>(UPDATE, {
        id: existing.id, title: existing.title || menuTitle, handle, items: shopifyItems,
      });
      return res?.menuUpdate?.userErrors ?? [];
    }
    const res = await client.request<{ menuCreate?: { userErrors: UserErrors } }>(CREATE, { title: menuTitle, handle, items: shopifyItems });
    return res?.menuCreate?.userErrors ?? [];
  };
  let errors = await send(false);
  // If Shopify won't take on-site paths like "/shop" as links, send full links on the site's domain.
  if (errors.some((e) => (e.field ?? []).some((f) => /url/i.test(f)) || /url/i.test(e.message))) errors = await send(true);
  if (errors.length) throw new Error(errors.map((e) => e.message).join('; '));
}

/** Saves already-checked menus. The caller checks the admin and expires MENUS_TAG. */
export async function writeSiteMenus(menus: SiteMenus): Promise<void> {
  // Demo mode never writes to the real store, even when the Shopify keys are set.
  if (menusInMemory() || (await isDemo())) {
    g.__nomadicaDemoMenus = structuredClone(menus);
    return;
  }
  const client = getAdminClient();
  if (!client) throw new Error('Shopify is not connected');
  const data = await client.request<MenusResult>(READ, {}, 'admin', { cache: 'no-store' });
  const nodes = data?.menus?.nodes ?? [];
  await saveMenu(HEADER_HANDLE, 'Main menu', menus.header, nodes.find((m) => m.handle === HEADER_HANDLE));
  await saveMenu(FOOTER_HANDLE, 'Footer menu', menus.footer, nodes.find((m) => m.handle === FOOTER_HANDLE));
}

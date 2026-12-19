// lib/shopify/site-pages.ts
//
// Reads and saves the text of the website's information pages and store policies (see
// lib/content/default-pages.ts). Server only.
//
// Where the text lives:
//  - With the Shopify Admin keys: in Shopify. Policies are the store's own policies
//    (Settings → Policies in Shopify Admin); About, Sustainability and FAQ are Shopify Pages
//    (Online Store → Pages) with the handles about, sustainability and faq. Website reads are
//    cached under PAGES_TAG; saving expires the tag so the site updates at once.
//  - On a developer's computer without the keys (`next dev`): in this server's memory, shared
//    by the demo dashboard and the website, so a demo edit shows on the site straight away.
//    The dashboard's demo mode never writes to Shopify, even when the keys are set.
//  - Nothing saved, or Shopify can't be reached: null, and the page shows its built-in text.
import { cache } from 'react';
import { getAdminClient } from './admin';
import { isDemo } from '@/lib/content/demo';
import { sanitizeDescriptionHtml } from '@/lib/products/description';
import {
  PAGE_HANDLES, PAGES_TAG, SITE_PAGES,
  type AdminSitePage, type PageHandle, type PolicyType, type SitePageDef, type SitePageKey,
} from '@/lib/content/default-pages';

/** Saved text for the website, already sanitised. */
export interface SiteContent {
  title: string;
  bodyHtml: string;
  updatedAt: string | null;
}

// --- Memory (development without keys, and the dashboard's demo mode) -----------------------

type MemPolicy = { body: string; updatedAt: string };
type MemPage = { title: string; body: string; published: boolean; updatedAt: string };
type Mem = { policies: Partial<Record<PolicyType, MemPolicy>>; pages: Partial<Record<PageHandle, MemPage>> };
const g = globalThis as unknown as { __nomadicaSitePages?: Mem };
const mem = (): Mem => (g.__nomadicaSitePages ??= { policies: {}, pages: {} });

/** Development without Shopify Admin keys: page text lives in memory. */
export function sitePagesInMemory(): boolean {
  return process.env.NODE_ENV !== 'production' && !getAdminClient();
}

// --- Shopify -------------------------------------------------------------------------------

const POLICIES_QUERY = `query SitePolicies { shop { shopPolicies { id title body type updatedAt } } }`;
const PAGES_QUERY = `query SitePages($query: String!) {
  pages(first: 50, query: $query) { nodes { id title handle body isPublished updatedAt } }
}`;
const PAGES_SEARCH = PAGE_HANDLES.map((h) => `handle:${h}`).join(' OR ');

const POLICY_UPDATE = `mutation SavePolicy($shopPolicy: ShopPolicyInput!) {
  shopPolicyUpdate(shopPolicy: $shopPolicy) { shopPolicy { id } userErrors { field message } }
}`;
const PAGE_CREATE = `mutation CreatePage($page: PageCreateInput!) {
  pageCreate(page: $page) { page { id } userErrors { field message code } }
}`;
const PAGE_UPDATE = `mutation UpdatePage($id: ID!, $page: PageUpdateInput!) {
  pageUpdate(id: $id, page: $page) { page { id } userErrors { field message code } }
}`;

type ShopifyPolicy = { id: string; title: string; body: string; type: string; updatedAt?: string | null };
type ShopifyPage = { id: string; title: string; handle: string; body: string; isPublished: boolean; updatedAt: string | null };
type UserError = { message: string };

type Fresh = { cache: RequestCache };
type Cached = { next: { tags: string[]; revalidate: number } };
const CACHED: Cached = { next: { tags: [PAGES_TAG], revalidate: 3600 } };
const FRESH: Fresh = { cache: 'no-store' };

async function fetchPolicies(options: Fresh | Cached): Promise<ShopifyPolicy[]> {
  const client = getAdminClient();
  if (!client) return [];
  const data = await client.request<{ shop?: { shopPolicies?: ShopifyPolicy[] } }>(POLICIES_QUERY, {}, 'admin', options);
  return data?.shop?.shopPolicies ?? [];
}

async function fetchPages(options: Fresh | Cached): Promise<ShopifyPage[]> {
  const client = getAdminClient();
  if (!client) return [];
  const data = await client.request<{ pages?: { nodes?: ShopifyPage[] } }>(PAGES_QUERY, { query: PAGES_SEARCH }, 'admin', options);
  // The search can match similar handles ("about-us"); only exact handles count.
  return (data?.pages?.nodes ?? []).filter((p) => (PAGE_HANDLES as readonly string[]).includes(p.handle));
}

const cachedPolicies = cache(() => fetchPolicies(CACHED));
const cachedPages = cache(() => fetchPages(CACHED));

function toContent(title: string, body: string | null | undefined, updatedAt: string | null): SiteContent | null {
  const bodyHtml = sanitizeDescriptionHtml(body);
  return bodyHtml ? { title, bodyHtml, updatedAt } : null;
}

// --- For the website -------------------------------------------------------------------------

/** A store policy's saved text, or null to show the built-in text. */
export async function getPolicyContent(type: PolicyType): Promise<SiteContent | null> {
  if (sitePagesInMemory()) {
    const p = mem().policies[type];
    return p ? toContent('', p.body, p.updatedAt) : null;
  }
  try {
    const p = (await cachedPolicies()).find((x) => x.type === type);
    return p ? toContent(p.title, p.body, p.updatedAt ?? null) : null;
  } catch (err) {
    console.error(`Could not load the ${type} from Shopify; showing the built-in text:`, err);
    return null;
  }
}

/** A page's saved text when it is shown on the website, or null to show the built-in text. */
export async function getPageContent(handle: PageHandle): Promise<SiteContent | null> {
  if (sitePagesInMemory()) {
    const p = mem().pages[handle];
    return p?.published ? toContent(p.title, p.body, p.updatedAt) : null;
  }
  try {
    const p = (await cachedPages()).find((x) => x.handle === handle);
    return p?.isPublished ? toContent(p.title, p.body, p.updatedAt) : null;
  } catch (err) {
    console.error(`Could not load the "${handle}" page from Shopify; showing the built-in text:`, err);
    return null;
  }
}

// --- For the dashboard -----------------------------------------------------------------------

export type SitePagesMode = 'shopify' | 'demo';

/** Where the dashboard reads and writes, or null when Shopify isn't connected. */
export async function sitePagesMode(): Promise<SitePagesMode | null> {
  if (sitePagesInMemory() || (await isDemo())) return 'demo';
  return getAdminClient() ? 'shopify' : null;
}

function adminView(def: SitePageDef, policies: ShopifyPolicy[] | Mem['policies'], pages: ShopifyPage[] | Mem['pages']): AdminSitePage {
  if (def.kind === 'policy') {
    const p = Array.isArray(policies) ? policies.find((x) => x.type === def.policyType) : policies[def.policyType];
    const body = p?.body ?? '';
    return { key: def.key, saved: body.trim() !== '', published: true, title: def.label, body, updatedAt: p?.updatedAt ?? null };
  }
  const p = Array.isArray(pages) ? pages.find((x) => x.handle === def.handle) : pages[def.handle];
  if (!p) return { key: def.key, saved: false, published: false, title: '', body: '', updatedAt: null };
  const published = 'isPublished' in p ? p.isPublished : p.published;
  return { key: def.key, saved: true, published, title: p.title, body: p.body ?? '', updatedAt: p.updatedAt ?? null };
}

/** Every page and policy as Shopify (or the demo memory) has it. Throws if Shopify fails. */
export async function getSitePagesForAdmin(mode: SitePagesMode): Promise<Record<SitePageKey, AdminSitePage>> {
  let policies: ShopifyPolicy[] | Mem['policies'];
  let pages: ShopifyPage[] | Mem['pages'];
  if (mode === 'demo') {
    ({ policies, pages } = mem());
  } else {
    [policies, pages] = await Promise.all([fetchPolicies(FRESH), fetchPages(FRESH)]);
  }
  return Object.fromEntries(SITE_PAGES.map((def) => [def.key, adminView(def, policies, pages)])) as Record<SitePageKey, AdminSitePage>;
}

export type WriteResult = { ok: true } | { ok: false; error: string };

const userErrors = (errors: UserError[] | undefined): WriteResult =>
  errors?.length ? { ok: false, error: errors.map((e) => e.message).join(' ') } : { ok: true };

/**
 * Saves a page or policy. `bodyHtml: null` keeps the saved text as it is. For a policy an empty
 * body removes it from Shopify (the website goes back to its built-in text). The caller checks
 * the admin, validates the input and expires PAGES_TAG. Shopify errors are thrown.
 */
export async function writeSitePage(
  mode: SitePagesMode,
  def: SitePageDef,
  change: { title: string; bodyHtml: string | null; published: boolean },
): Promise<WriteResult> {
  const now = new Date().toISOString();

  if (mode === 'demo') {
    const m = mem();
    if (def.kind === 'policy') {
      if (change.bodyHtml === null) return { ok: true };
      if (change.bodyHtml === '') delete m.policies[def.policyType];
      else m.policies[def.policyType] = { body: change.bodyHtml, updatedAt: now };
    } else {
      const before = m.pages[def.handle];
      const body = change.bodyHtml ?? before?.body ?? '';
      m.pages[def.handle] = { title: change.title, body, published: change.published, updatedAt: now };
    }
    return { ok: true };
  }

  const client = getAdminClient();
  if (!client) return { ok: false, error: 'Shopify is not connected.' };

  if (def.kind === 'policy') {
    if (change.bodyHtml === null) return { ok: true };
    const r = await client.request<{ shopPolicyUpdate?: { userErrors?: UserError[] } }>(POLICY_UPDATE, {
      shopPolicy: { type: def.policyType, body: change.bodyHtml },
    });
    return userErrors(r?.shopPolicyUpdate?.userErrors);
  }

  const existing = (await fetchPages(FRESH)).find((p) => p.handle === def.handle);
  const page: Record<string, unknown> = { title: change.title, isPublished: change.published };
  if (change.bodyHtml !== null) page.body = change.bodyHtml;
  if (existing) {
    const r = await client.request<{ pageUpdate?: { userErrors?: UserError[] } }>(PAGE_UPDATE, { id: existing.id, page });
    return userErrors(r?.pageUpdate?.userErrors);
  }
  const r = await client.request<{ pageCreate?: { userErrors?: UserError[] } }>(PAGE_CREATE, {
    page: { ...page, handle: def.handle, body: change.bodyHtml ?? '' },
  });
  return userErrors(r?.pageCreate?.userErrors);
}

/** Test helper: forget everything kept in memory. */
export function resetSitePagesMemory(): void {
  g.__nomadicaSitePages = { policies: {}, pages: {} };
}

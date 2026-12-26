'use server';
// Every change made in /admin goes through these actions. Each one checks that the caller is
// an admin, validates the input, writes as that user (so row-level security applies too) and
// expires the cached public content so the website shows the change on its next request.
import { withoutShopLists } from '@/lib/content/shop-lists';
import { cookies } from 'next/headers';
import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { adminForAction, type Admin } from '@/lib/content/auth';
import { HOME_TAG, VIDEOS_TAG } from '@/lib/content/read';
import { DEFAULT_HOME_SECTIONS, NEW_SECTION_DATA, SECTION_TYPES, checkSection, type SectionType } from '@/lib/content/sections';
import { youTubeId } from '@/lib/content/links';
import { createServiceClient, createUserClient } from '@/lib/content/supabase-server';
import { DEMO_COOKIE, DEMO_LOGIN, DEMO_PREVIEW_COOKIE, demoAllowed, isDemo } from '@/lib/content/demo';
import * as demo from '@/lib/content/demo-actions';
import { COLLECTION_INPUT, isCollectionGid, type AdminProduct } from '@/lib/content/collections';
import { collectionsBackend } from '@/lib/content/collections-backend';
import { COLLECTIONS_TAG } from '@/lib/shopify/visible-menus';
import { PRODUCT_INPUT, isPrintOnDemand, isProductGid, settleStock } from '@/lib/content/products';
import { productsBackend } from '@/lib/content/products-backend';
import { ARTICLE_INPUT, isArticleGid } from '@/lib/content/articles';
import { articlesBackend } from '@/lib/content/articles-backend';

export type ActionResult = { ok: true; message?: string; id?: string; /** Saved, but not all of it; `message` says what. */ warning?: boolean } | { ok: false; error: string };

const fail = (error: string): ActionResult => ({ ok: false, error });
const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

type Writer = { error: string } | { admin: Admin; db: SupabaseClient };

async function writer(): Promise<Writer> {
  const admin = await adminForAction();
  if ('error' in admin) return { error: admin.error };
  return { admin, db: await createUserClient() };
}

// --- Sections ---------------------------------------------------------------------------

/** Copies today's built-in layout into the database so it can be edited. Only when empty. */
export async function importDefaultLayout(): Promise<ActionResult> {
  if (await isDemo()) return demo.demoImportDefaultLayout();
  const w = await writer();
  if ('error' in w) return fail(w.error);
  const { count } = await w.db.from('sections').select('id', { count: 'exact', head: true }).eq('page', 'home');
  if ((count ?? 0) > 0) return fail('The page already has sections.');
  const rows = DEFAULT_HOME_SECTIONS.map((s) => ({
    page: 'home',
    type: s.type,
    position: s.position,
    is_active: true,
    data: s.data,
    updated_by: w.admin.userId,
  }));
  const { error } = await w.db.from('sections').insert(rows);
  if (error) return fail('Could not copy the current layout. Try again.');
  updateTag(HOME_TAG);
  return { ok: true };
}

/** Adds a new, hidden section of `type` at the bottom. Returns its id so the editor can open it. */
export async function createSection(type: string): Promise<ActionResult> {
  if (!(SECTION_TYPES as string[]).includes(type)) return fail('Unknown section type');
  if (await isDemo()) return demo.demoCreateSection(type);
  const w = await writer();
  if ('error' in w) return fail(w.error);
  const { data: last } = await w.db.from('sections').select('position').eq('page', 'home').order('position', { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await w.db
    .from('sections')
    .insert({
      page: 'home',
      type,
      position: (last?.position ?? 0) + 10,
      is_active: false, // Hidden until it has content and is saved as shown.
      data: NEW_SECTION_DATA[type as SectionType],
      updated_by: w.admin.userId,
    })
    .select('id')
    .single();
  if (error || !data) return fail('Could not add the section. Try again.');
  return { ok: true, id: data.id as string };
}

export async function saveSection(id: string, data: unknown, isActive: boolean): Promise<ActionResult> {
  if (!isUuid(id)) return fail('Unknown section');
  if (await isDemo()) return demo.demoSaveSection(id, data, isActive);
  const w = await writer();
  if ('error' in w) return fail(w.error);
  const { data: row } = await w.db.from('sections').select('type').eq('id', id).maybeSingle();
  if (!row) return fail('This section no longer exists.');
  const parsed = checkSection(row.type, data, !!isActive);
  if (!parsed.ok) return fail(parsed.error);
  const { error } = await w.db
    .from('sections')
    .update({ data: parsed.data, is_active: !!isActive, updated_at: new Date().toISOString(), updated_by: w.admin.userId })
    .eq('id', id);
  if (error) return fail('Could not save. Try again.');
  updateTag(HOME_TAG);
  return { ok: true, message: isActive ? 'Saved. It is live on the website now.' : 'Saved as a draft. It is not on the website.' };
}

export async function setSectionActive(id: string, isActive: boolean): Promise<ActionResult> {
  if (!isUuid(id)) return fail('Unknown section');
  if (await isDemo()) return demo.demoSetSectionActive(id, isActive);
  const w = await writer();
  if ('error' in w) return fail(w.error);
  if (isActive) {
    // Never show a section whose content isn't complete.
    const { data: row } = await w.db.from('sections').select('type, data').eq('id', id).maybeSingle();
    if (!row) return fail('This section no longer exists.');
    const parsed = checkSection(row.type, row.data, true);
    if (!parsed.ok) return fail(`Open the section and finish it first: ${parsed.error}`);
  }
  const { error } = await w.db.from('sections').update({ is_active: !!isActive, updated_by: w.admin.userId }).eq('id', id);
  if (error) return fail('Could not change it. Try again.');
  updateTag(HOME_TAG);
  return { ok: true };
}

export async function deleteSection(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return fail('Unknown section');
  // Deleting is for owners, the same as products, collections and articles.
  const owner = await adminForAction('owner');
  if ('error' in owner) return fail(owner.error);
  if (await isDemo()) return demo.demoDeleteSection(id);
  const w = await writer();
  if ('error' in w) return fail(w.error);
  const { error } = await w.db.from('sections').delete().eq('id', id);
  if (error) return fail('Could not delete it. Try again.');
  updateTag(HOME_TAG);
  return { ok: true };
}

/** Saves a new order: `ids` from top to bottom. */
export async function reorderSections(ids: string[]): Promise<ActionResult> {
  if (!Array.isArray(ids) || ids.length > 200 || !ids.every(isUuid)) return fail('Unknown sections');
  if (await isDemo()) return demo.demoReorderSections(ids);
  const w = await writer();
  if ('error' in w) return fail(w.error);
  const results = await Promise.all(
    ids.map((id, i) => w.db.from('sections').update({ position: (i + 1) * 10 }).eq('id', id)),
  );
  if (results.some((r) => r.error)) return fail('Could not save the new order. Reload and try again.');
  updateTag(HOME_TAG);
  return { ok: true };
}

// --- Travel videos ----------------------------------------------------------------------

export async function saveVideo(input: { id?: string; youtubeUrl: string; title: string; channelName: string; isActive: boolean }): Promise<ActionResult> {
  if (await isDemo()) return demo.demoSaveVideo(input);
  const url = String(input?.youtubeUrl ?? '').trim();
  if (!youTubeId(url)) return fail('Paste a YouTube link (a video, Short or youtu.be link).');
  const row = {
    youtube_url: url.slice(0, 300),
    title: String(input.title ?? '').trim().slice(0, 160),
    channel_name: String(input.channelName ?? '').trim().slice(0, 80) || 'Nomadica',
    is_active: !!input.isActive,
    updated_at: new Date().toISOString(),
  };
  const w = await writer();
  if ('error' in w) return fail(w.error);
  if (input.id) {
    if (!isUuid(input.id)) return fail('Unknown video');
    const { error } = await w.db.from('travel_videos').update({ ...row, updated_by: w.admin.userId }).eq('id', input.id);
    if (error) return fail('Could not save. Try again.');
  } else {
    const { data: last } = await w.db.from('travel_videos').select('position').order('position', { ascending: false }).limit(1).maybeSingle();
    const { error } = await w.db.from('travel_videos').insert({ ...row, position: (last?.position ?? 0) + 10, updated_by: w.admin.userId });
    if (error) return fail('Could not add the video. Try again.');
  }
  updateTag(VIDEOS_TAG);
  return { ok: true };
}

export async function deleteVideo(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return fail('Unknown video');
  // Deleting is for owners, the same as products, collections and articles.
  const owner = await adminForAction('owner');
  if ('error' in owner) return fail(owner.error);
  if (await isDemo()) return demo.demoDeleteVideo(id);
  const w = await writer();
  if ('error' in w) return fail(w.error);
  const { error } = await w.db.from('travel_videos').delete().eq('id', id);
  if (error) return fail('Could not delete it. Try again.');
  updateTag(VIDEOS_TAG);
  return { ok: true };
}

export async function reorderVideos(ids: string[]): Promise<ActionResult> {
  if (!Array.isArray(ids) || ids.length > 500 || !ids.every(isUuid)) return fail('Unknown videos');
  if (await isDemo()) return demo.demoReorderVideos(ids);
  const w = await writer();
  if ('error' in w) return fail(w.error);
  const results = await Promise.all(ids.map((id, i) => w.db.from('travel_videos').update({ position: (i + 1) * 10 }).eq('id', id)));
  if (results.some((r) => r.error)) return fail('Could not save the new order. Reload and try again.');
  updateTag(VIDEOS_TAG);
  return { ok: true };
}

// --- Admin users (owners only) ------------------------------------------------------------

/**
 * Adds a staff member with a temporary password the owner passes on to them. They are asked
 * to choose their own password after signing in (Account > Change password).
 */
export async function addAdmin(input: { email: string; password: string; role: 'owner' | 'editor' }): Promise<ActionResult> {
  const owner = await adminForAction('owner');
  if ('error' in owner) return fail(owner.error);
  const email = String(input?.email ?? '').trim().toLowerCase();
  const password = String(input?.password ?? '');
  const role = input?.role === 'owner' ? 'owner' : 'editor';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Enter a valid email.');
  if (password.length < 10) return fail('The temporary password needs at least 10 characters.');
  if (await isDemo()) return demo.demoAddAdmin(email, role);

  const service = createServiceClient();
  let userId: string | undefined;
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.data.user) {
    userId = created.data.user.id;
  } else {
    // Already has a login (for example a former admin): look it up instead.
    const { data: list } = await service.auth.admin.listUsers({ perPage: 1000 });
    userId = list?.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (!userId) return fail('Could not create the login. Try a different email.');
  }
  const { error } = await service.from('admins').upsert({ user_id: userId, email, role }, { onConflict: 'user_id' });
  if (error) return fail('Could not give access. Try again.');
  return { ok: true, message: `${email} can now sign in. Send them the temporary password privately.` };
}

export async function removeAdmin(userId: string): Promise<ActionResult> {
  const owner = await adminForAction('owner');
  if ('error' in owner) return fail(owner.error);
  if (!isUuid(userId)) return fail('Unknown user');
  if (await isDemo()) return demo.demoRemoveAdmin(userId);
  if (userId === owner.userId) return fail("You can't remove yourself.");
  const { error } = await createServiceClient().from('admins').delete().eq('user_id', userId);
  if (error) return fail('Could not remove access. Try again.');
  return { ok: true };
}

export async function signOut(): Promise<void> {
  if (await isDemo()) {
    const jar = await cookies();
    jar.delete(DEMO_COOKIE);
    jar.delete(DEMO_PREVIEW_COOKIE);
    redirect('/admin/login');
  }
  const supabase = await createUserClient();
  await supabase.auth.signOut();
  redirect('/admin/login');
}

/**
 * The local demo login (DEMO_LOGIN in lib/content/demo.ts): signs in as a pretend owner with
 * sample content kept in memory. Only works under `next dev`; in production it always fails.
 */
export async function demoSignIn(email: string, password: string): Promise<ActionResult> {
  if (!demoAllowed()) return fail('Email or password is wrong.');
  if (String(email).trim().toLowerCase() !== DEMO_LOGIN.email || password !== DEMO_LOGIN.password) {
    return fail('Email or password is wrong.');
  }
  const jar = await cookies();
  jar.set(DEMO_COOKIE, '1', { httpOnly: true, sameSite: 'lax', path: '/admin', maxAge: 60 * 60 * 8 });
  // Lets the local website preview the demo's home page (lib/content/read.ts).
  jar.set(DEMO_PREVIEW_COOKIE, '1', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 8 });
  return { ok: true };
}

// --- Shopify collections -------------------------------------------------------------------
// Saved straight into Shopify through the Admin API (or the in-memory store in local demo).

const NO_SHOPIFY = 'The Shopify connection isn’t set up yet (the Shopify app’s Client ID and secret are missing).';

async function shopifyFailure(err: unknown): Promise<ActionResult> {
  console.error('Shopify collections request failed:', err);
  return fail('Shopify didn’t accept the change. Try again in a minute; if it keeps failing, check the Shopify app’s access.');
}

/** Products for the collection editor's picker. */
export async function searchCollectionProducts(term: string): Promise<{ ok: true; products: AdminProduct[] } | { ok: false; error: string }> {
  const admin = await adminForAction();
  if ('error' in admin) return { ok: false, error: admin.error };
  const backend = await collectionsBackend();
  if (!backend) return { ok: false, error: NO_SHOPIFY };
  try {
    return { ok: true, products: await backend.searchProducts(String(term ?? '').slice(0, 80)) };
  } catch (err) {
    const r = await shopifyFailure(err);
    return { ok: false, error: r.ok ? '' : r.error };
  }
}

/** Creates (id = null) or updates a collection in Shopify. Returns the id. */
export async function saveCollection(id: string | null, input: unknown): Promise<ActionResult> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  if (id !== null && !isCollectionGid(id)) return fail('Unknown collection');
  const parsed = COLLECTION_INPUT.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Check the form and try again.');
  const backend = await collectionsBackend();
  if (!backend) return fail(NO_SHOPIFY);
  const note = backend.mode === 'demo' ? ' (Demo: Shopify is not changed.)' : '';
  try {
    if (id === null) {
      const r = await backend.create(parsed.data);
      updateTag(COLLECTIONS_TAG); // The menus leave out hidden collections.
      if ('error' in r) return fail(r.error);
      return { ok: true, id: r.id, message: `Collection created in Shopify.${note}` };
    }
    const before = await backend.get(id);
    if (!before) return fail('This collection no longer exists in Shopify.');
    const r = await backend.update(before, parsed.data);
    updateTag(COLLECTIONS_TAG); // The menus leave out hidden collections.
    if ('error' in r) return fail(r.error);
    return { ok: true, id, message: `Saved to Shopify. The website shows it straight away.${note}` };
  } catch (err) {
    return shopifyFailure(err);
  }
}

export async function setCollectionPublished(id: string, published: boolean): Promise<ActionResult> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  if (!isCollectionGid(id)) return fail('Unknown collection');
  const backend = await collectionsBackend();
  if (!backend) return fail(NO_SHOPIFY);
  try {
    const r = await backend.setPublished(id, !!published);
    updateTag(COLLECTIONS_TAG); // The menus leave out hidden collections.
    return 'error' in r ? fail(r.error) : { ok: true };
  } catch (err) {
    return shopifyFailure(err);
  }
}

/** Deletes a collection from Shopify for good. Owners only, and the title must be typed. */
export async function deleteCollection(id: string, typedTitle: string): Promise<ActionResult> {
  const owner = await adminForAction('owner');
  if ('error' in owner) return fail(owner.error);
  if (!isCollectionGid(id)) return fail('Unknown collection');
  const backend = await collectionsBackend();
  if (!backend) return fail(NO_SHOPIFY);
  try {
    const c = await backend.get(id);
    if (!c) return fail('This collection no longer exists in Shopify.');
    if (String(typedTitle ?? '').trim() !== c.title.trim()) return fail('Type the collection’s name exactly to delete it.');
    const r = await backend.remove(id);
    updateTag(COLLECTIONS_TAG); // The menus leave out hidden collections.
    return 'error' in r ? fail(r.error) : { ok: true };
  } catch (err) {
    return shopifyFailure(err);
  }
}

/** Collections (handle and title) for the home page section editors. */
export async function listCollectionOptions(): Promise<{ handle: string; title: string }[] | null> {
  const admin = await adminForAction();
  if ('error' in admin) return null;
  const backend = await collectionsBackend();
  if (!backend) return null;
  try {
    return withoutShopLists(await backend.list()).map(({ handle, title }) => ({ handle, title }));
  } catch (err) {
    console.error('Could not list collections:', err);
    return null;
  }
}

// --- Shopify products ----------------------------------------------------------------------
// Saved straight into Shopify through the Admin API (or the in-memory store in local demo).

/** Creates (id = null) or updates a product in Shopify. Returns its id. */
export async function saveProduct(id: string | null, input: unknown): Promise<ActionResult> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  if (id !== null && !isProductGid(id)) return fail('Unknown product');
  const parsed = PRODUCT_INPUT.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Check the form and try again.');
  const backend = await productsBackend();
  if (!backend) return fail(NO_SHOPIFY);
  const note = backend.mode === 'demo' ? ' (Demo: Shopify is not changed.)' : '';
  try {
    const before = id === null ? null : await backend.get(id);
    if (id !== null && !before) return fail('This product no longer exists in Shopify.');
    // Which pages show it is chosen on those pages, so saving the product never changes that.
    const stock = settleStock(before?.variants ?? [], parsed.data.variants);
    let input = { ...parsed.data, variants: stock.rows, published: parsed.data.published ?? before?.published ?? true, collectionIds: before?.collectionIds ?? [] };
    if (before && isPrintOnDemand(before)) {
      // Print-on-demand products: sizes, colours and SKUs stay exactly as the print app set them.
      const edits = new Map(input.variants.filter((v) => v.id).map((v) => [v.id, v]));
      input = {
        ...input,
        options: before.options,
        variants: before.variants.map((v) => {
          const e = edits.get(v.id);
          return { ...v, price: e?.price ?? v.price, compareAtPrice: e?.compareAtPrice ?? v.compareAtPrice, stock: e?.stock ?? v.stock };
        }),
      };
    }
    const r = await backend.save(before, input);
    if ('error' in r) return fail(r.error);
    const warning = [r.warning, stock.stale ? 'some stock numbers changed while you were editing (maybe a new order), so yours weren’t used. Reload the page to see the new numbers.' : ''].filter(Boolean).join(' Also, ');
    if (warning) return { ok: true, id: r.id, warning: true, message: `Saved, but ${warning}` };
    return { ok: true, id: r.id, message: `${before ? 'Saved.' : 'Product added. To show it to customers, select it on Home, Shop All, New Arrivals, Best Sellers or a collection.'}${note}` };
  } catch (err) {
    return shopifyFailure(err);
  }
}

export async function setProductPublished(id: string, published: boolean): Promise<ActionResult> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  if (!isProductGid(id)) return fail('Unknown product');
  const backend = await productsBackend();
  if (!backend) return fail(NO_SHOPIFY);
  try {
    const r = await backend.setPublished(id, !!published);
    return 'error' in r ? fail(r.error) : { ok: true };
  } catch (err) {
    return shopifyFailure(err);
  }
}

/** Deletes a product from Shopify for good. Owners only, and the title must be typed. */
export async function deleteProduct(id: string, typedTitle: string): Promise<ActionResult> {
  const owner = await adminForAction('owner');
  if ('error' in owner) return fail(owner.error);
  if (!isProductGid(id)) return fail('Unknown product');
  const backend = await productsBackend();
  if (!backend) return fail(NO_SHOPIFY);
  try {
    const p = await backend.get(id);
    if (!p) return fail('This product no longer exists in Shopify.');
    if (String(typedTitle ?? '').trim() !== p.title.trim()) return fail('Type the product’s name exactly to delete it.');
    const r = await backend.remove(id);
    return 'error' in r ? fail(r.error) : { ok: true };
  } catch (err) {
    return shopifyFailure(err);
  }
}

// --- Journal articles (Shopify blog) --------------------------------------------------------
// Saved straight into the Shopify blog the website's /journal page reads (or the in-memory
// blog in local demo).

/** Creates (id = null) or updates an article in Shopify. Returns the id. */
export async function saveArticle(id: string | null, input: unknown): Promise<ActionResult> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  if (id !== null && !isArticleGid(id)) return fail('Unknown article');
  const parsed = ARTICLE_INPUT.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Check the form and try again.');
  const backend = await articlesBackend();
  if (!backend) return fail(NO_SHOPIFY);
  const note = backend.mode === 'demo' ? ' (Demo: Shopify is not changed.)' : '';
  const where = parsed.data.published ? 'It is on the Journal page now.' : 'It is saved as a draft, not on the website yet.';
  try {
    if (id === null) {
      const r = await backend.create(parsed.data);
      if ('error' in r) return fail(r.error);
      return { ok: true, id: r.id, message: `Article saved to Shopify. ${where}${note}` };
    }
    const before = await backend.get(id);
    if (!before) return fail('This article no longer exists in Shopify.');
    const r = await backend.update(before, parsed.data);
    if ('error' in r) return fail(r.error);
    return { ok: true, id, message: `Saved to Shopify. ${where}${note}` };
  } catch (err) {
    return shopifyFailure(err);
  }
}

export async function setArticlePublished(id: string, published: boolean): Promise<ActionResult> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  if (!isArticleGid(id)) return fail('Unknown article');
  const backend = await articlesBackend();
  if (!backend) return fail(NO_SHOPIFY);
  try {
    const before = await backend.get(id);
    if (!before) return fail('This article no longer exists in Shopify.');
    const r = await backend.setPublished(id, !!published);
    return 'error' in r ? fail(r.error) : { ok: true };
  } catch (err) {
    return shopifyFailure(err);
  }
}

/** Deletes an article from Shopify for good. Owners only, and the title must be typed. */
export async function deleteArticle(id: string, typedTitle: string): Promise<ActionResult> {
  const owner = await adminForAction('owner');
  if ('error' in owner) return fail(owner.error);
  if (!isArticleGid(id)) return fail('Unknown article');
  const backend = await articlesBackend();
  if (!backend) return fail(NO_SHOPIFY);
  try {
    const a = await backend.get(id);
    if (!a) return fail('This article no longer exists in Shopify.');
    if (String(typedTitle ?? '').trim() !== a.title.trim()) return fail('Type the article’s title exactly to delete it.');
    const r = await backend.remove(id);
    return 'error' in r ? fail(r.error) : { ok: true };
  } catch (err) {
    return shopifyFailure(err);
  }
}

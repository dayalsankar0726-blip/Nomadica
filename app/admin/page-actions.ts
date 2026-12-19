'use server';
// Saving the website's information pages (About, Sustainability, FAQ) and store policies
// (Privacy, Returns, Shipping, Terms) from Pages & policies. Pages go to Shopify Pages,
// policies to Shopify's own store policies. Policies are legal text, so only owners change them.
import { updateTag } from 'next/cache';
import { adminForAction } from '@/lib/content/auth';
import { textToArticleHtml } from '@/lib/content/articles';
import { PAGES_TAG, SITE_PAGE_INPUT, sitePageDef, type SitePageDef } from '@/lib/content/default-pages';
import { getSitePagesForAdmin, sitePagesMode, writeSitePage, type SitePagesMode } from '@/lib/shopify/site-pages';

export type PageActionResult = { ok: true; message: string } | { ok: false; error: string };

const fail = (error: string): PageActionResult => ({ ok: false, error });

const NO_SHOPIFY = 'The Shopify connection isn’t set up yet, so this can’t be saved. Until then the website shows its built-in text.';

function shopifyError(def: SitePageDef, err: unknown): PageActionResult {
  console.error(`Could not save "${def.label}" to Shopify:`, err);
  const msg = err instanceof Error ? err.message : '';
  if (/access denied|required access|scope|permission|not approved/i.test(msg)) {
    const scope = def.kind === 'policy' ? 'write_legal_policies' : 'write_online_store_pages';
    return fail(`Shopify refused: the dashboard app needs the ${scope} permission.`);
  }
  return fail('Shopify didn’t accept the change. Check the connection and try again in a minute.');
}

async function allowed(def: SitePageDef) {
  return adminForAction(def.kind === 'policy' ? 'owner' : 'editor');
}

/** Saves the text (and for pages the title and "Show on website"). */
export async function saveSitePageContent(key: unknown, input: unknown): Promise<PageActionResult> {
  const def = sitePageDef(key);
  if (!def) return fail('Unknown page.');
  const admin = await allowed(def);
  if ('error' in admin) return fail(def.kind === 'policy' && admin.error === 'Only an owner can do this.' ? 'Only an owner can change policies, because they are legal text.' : admin.error);
  const parsed = SITE_PAGE_INPUT.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Check the form and try again.');
  const { title, body, bodyChanged, published } = parsed.data;
  if (def.kind === 'page' && !title) return fail('Give the page a title.');
  if (bodyChanged && !body) {
    return fail(def.kind === 'policy'
      ? 'Write the policy before saving. To go back to the built-in text, use “Use built-in text”.'
      : 'Write the page text before saving.');
  }
  const bodyHtml = bodyChanged ? textToArticleHtml(body) : null;
  if (bodyChanged && !bodyHtml) return fail('Write some text before saving.');
  if (def.kind === 'policy' && bodyHtml === null) return { ok: true, message: 'Nothing changed.' };

  const mode = await sitePagesMode();
  if (!mode) return fail(NO_SHOPIFY);
  try {
    const r = await writeSitePage(mode, def, { title, bodyHtml, published: def.kind === 'policy' ? true : published });
    if (!r.ok) return fail(`Shopify didn’t accept it: ${r.error}`);
  } catch (err) {
    return shopifyError(def, err);
  }
  updateTag(PAGES_TAG);
  const note = mode === 'demo' ? ' (Demo: Shopify is not changed.)' : '';
  const where = def.kind === 'page' && !published
    ? 'It is kept in Shopify but hidden, so the website still shows its built-in text.'
    : 'The website shows it now.';
  return { ok: true, message: `Saved in Shopify. ${where}${note}` };
}

/** Puts the website back on its built-in text: removes the policy, or hides the page. */
export async function restoreBuiltInText(key: unknown): Promise<PageActionResult> {
  const def = sitePageDef(key);
  if (!def) return fail('Unknown page.');
  const admin = await allowed(def);
  if ('error' in admin) return fail(def.kind === 'policy' && admin.error === 'Only an owner can do this.' ? 'Only an owner can change policies, because they are legal text.' : admin.error);
  const mode = await sitePagesMode();
  if (!mode) return fail(NO_SHOPIFY);
  try {
    // A page keeps its title and text in Shopify (hidden); a policy is removed from Shopify.
    const r = def.kind === 'policy'
      ? await writeSitePage(mode, def, { title: '', bodyHtml: '', published: true })
      : await hidePage(mode, def);
    if (!r.ok) return fail(`Shopify didn’t accept it: ${r.error}`);
  } catch (err) {
    return shopifyError(def, err);
  }
  updateTag(PAGES_TAG);
  const note = mode === 'demo' ? ' (Demo: Shopify is not changed.)' : '';
  return {
    ok: true,
    message: def.kind === 'policy'
      ? `The policy was removed from Shopify. The website shows the built-in text again.${note}`
      : `The page is hidden in Shopify. The website shows the built-in text again.${note}`,
  };
}

async function hidePage(mode: SitePagesMode, def: SitePageDef) {
  const current = (await getSitePagesForAdmin(mode))[def.key];
  if (!current.saved) return { ok: true } as const;
  return writeSitePage(mode, def, { title: current.title || def.label, bodyHtml: null, published: false });
}

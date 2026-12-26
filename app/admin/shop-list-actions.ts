'use server';
// Shop → Shop All / New Arrivals / Best Sellers: saves which products the admin ticked. The
// selection is a Shopify collection with the page's handle (lib/content/shop-lists.ts), made on
// the first save. The website page shows exactly those products.
import { updateTag } from 'next/cache';
import { adminForAction } from '@/lib/content/auth';
import { collectionsBackend } from '@/lib/content/collections-backend';
import { SHOP_LISTS, type ShopListSlug } from '@/lib/content/shop-lists';
import { SETTINGS_TAG } from '@/lib/settings/site-settings';
import { changeSiteSettings } from '@/lib/settings/server';

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const PRODUCT = /^gid:\/\/shopify\/Product\/\d{1,20}$/;

export async function saveShopSelection(slug: string, productIds: string[]): Promise<Result> {
  const admin = await adminForAction();
  if ('error' in admin) return fail(admin.error);
  const list = SHOP_LISTS[slug as ShopListSlug];
  if (!list) return fail('Unknown page.');
  if (!Array.isArray(productIds) || productIds.length > 1000 || !productIds.every((id) => typeof id === 'string' && PRODUCT.test(id))) {
    return fail('Select products from the list.');
  }
  const ids = [...new Set(productIds)];
  const backend = await collectionsBackend();
  if (!backend) return fail('Shopify isn’t connected yet, so this can’t be saved.');
  try {
    const all = await backend.list();
    const found = list.handles.map((h) => all.find((c) => c.handle === h)).find(Boolean);
    if (found) {
      const before = await backend.get(found.id);
      if (!before) return fail('Shopify is still updating. Reload the page and try again.');
      if (before.kind === 'smart') return fail(`“${before.title}” fills itself by rules in Shopify. Delete it on the Collections page in Shopify, then save here again.`);
      if (!before.membershipEditableHere) return fail('This page has too many products to change here.');
      const saved = await backend.update(before, {
        title: before.title,
        description: before.description,
        descriptionChanged: false,
        imageUrl: before.imageUrl ?? '',
        imageAlt: before.imageAlt,
        published: true,
        kind: 'manual',
        productIds: ids,
        tagRules: [],
        matchAll: true,
      });
      if ('error' in saved) return fail(saved.error);
    } else {
      const created = await backend.create({
        title: list.title, description: '', descriptionChanged: false, imageUrl: '', imageAlt: '',
        published: false, kind: 'manual', productIds: ids, tagRules: [], matchAll: true,
      });
      if ('error' in created) return fail(created.error);
      const made = await backend.get(created.id);
      if (made && !list.handles.includes(made.handle)) {
        await backend.remove(created.id); // Just made here and unusable under another address.
        return fail(`Something else in Shopify already uses the address “${list.handles[0]}”. Rename or delete it, then try again.`);
      }
      const shown = await backend.setPublished(created.id, true);
      if ('error' in shown) return fail(shown.error);
    }
    // From the first Shop All choice on, products that aren't selected anywhere are hidden.
    if (list.kind === 'all') {
      await changeSiteSettings((s) => ({ ...s, productPages: { shopAll: true } }));
      updateTag(SETTINGS_TAG);
    }
    return { ok: true };
  } catch (err) {
    console.error('Could not save the product selection:', err);
    return fail('Couldn’t save to Shopify. Check the connection and try again.');
  }
}

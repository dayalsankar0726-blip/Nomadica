'use server';
// Shop → New Arrivals / Best Sellers: let the admin choose the products by hand. That is a
// Shopify collection with the list's handle ("new-arrivals" / "best-sellers"): the website
// shows it instead of the automatic list while it is shown on the website.
import { adminForAction } from '@/lib/content/auth';
import { collectionsBackend } from '@/lib/content/collections-backend';
import { SHOP_LISTS, type ShopListSlug } from '@/lib/content/shop-lists';

type Result = { ok: true; id: string } | { ok: false; error: string };

export async function startShopList(slug: string): Promise<Result> {
  const admin = await adminForAction();
  if ('error' in admin) return { ok: false, error: admin.error };
  const list = SHOP_LISTS[slug as ShopListSlug];
  if (!list) return { ok: false, error: 'Unknown list.' };
  const backend = await collectionsBackend();
  if (!backend) return { ok: false, error: 'Shopify isn’t connected yet, so this list can’t be set up.' };
  try {
    // Already set up (perhaps in Shopify directly): open that one.
    const existing = (await backend.list()).find((c) => list.handles.includes(c.handle));
    if (existing) return { ok: true, id: existing.id };
    // Hidden at first, so the website keeps the automatic list until products are added.
    const created = await backend.create({
      title: list.title,
      description: '',
      descriptionChanged: false,
      imageUrl: '',
      imageAlt: '',
      published: false,
      kind: 'manual',
      productIds: [],
      tagRules: [],
      matchAll: true,
    });
    if ('error' in created) return { ok: false, error: created.error };
    const saved = await backend.get(created.id);
    if (saved && !list.handles.includes(saved.handle)) {
      return {
        ok: false,
        error: `Shopify named the new collection “${saved.handle}” because “${list.handles[0]}” is already used. Rename or delete the other one in Shopify, then try again.`,
      };
    }
    return { ok: true, id: created.id };
  } catch (err) {
    console.error('Could not set up the shop list:', err);
    return { ok: false, error: 'Couldn’t reach Shopify. Try again.' };
  }
}

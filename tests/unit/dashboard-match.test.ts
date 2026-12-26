// What the dashboard allows must read correctly on the website.
import { describe, expect, it, vi } from 'vitest';
import { policyFacts } from '@/components/support/policyFacts';
import { aboutContent, defaultPageText, type SitePageKey } from '@/lib/content/default-pages';
import { DEFAULT_TICKER, fillTickerText } from '@/lib/content/sections';
import type { SiteMenuItem } from '@/lib/content/default-menus';
import { withoutHiddenCollections } from '@/lib/shopify/visible-menus';
import { pageBanner } from '@/lib/settings/page-banners';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings, policyInfo, siteInfo, type SiteSettings } from '@/lib/settings/site-settings';

vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
const SITE_PAGE_KEYS: SitePageKey[] = ['about', 'sustainability', 'faq', 'privacy-policy', 'return-policy', 'shipping-policy', 'terms'];
const ctx = (rules: Partial<SiteSettings['rules']>) => {
  const s = { ...DEFAULT_SITE_SETTINGS, rules: { ...DEFAULT_SITE_SETTINGS.rules, ...rules } };
  return { site: siteInfo(s), policy: policyInfo(s) };
};
const allText = (rules: Partial<SiteSettings['rules']>) => SITE_PAGE_KEYS.map((k) => defaultPageText(k, ctx(rules))).join('\n');

describe('shop rules at zero', () => {
  it('never says "0 days" or "₹0" on any page', () => {
    for (const rules of [{ returnDays: 0, shippingFee: 0 }, { returnDays: 0, freeShippingThreshold: 0 }]) {
      const text = allText(rules);
      expect(text).not.toMatch(/\b0[ -]days?\b/i);
      expect(text).not.toMatch(/₹\s?0(?!\d)/);
      expect(text).toContain('Shipping is free on every order.');
      expect(text).toContain('only for damaged, defective or wrong items');
    }
    expect(aboutContent(ctx({ returnDays: 0 })).whyChoose.some((w) => /Return/.test(w.title))).toBe(false);
  });
  it('says 1 day, not 1 days, and keeps the usual wording otherwise', () => {
    expect(policyFacts(ctx({ returnDays: 1 }).policy).RETURNS_SHORT).toBe('Returns are accepted within 1 day of delivery.');
    const f = policyFacts(ctx({}).policy);
    expect(f.SHIPPING_FEE_TEXT).toBe('Shipping is ₹99 on orders below ₹2,000, and free on orders of ₹2,000 or more.');
    expect(f.RETURN_WINDOW_TEXT).toBe('You can request a return within 3 days of delivery.');
  });
  it('the highlights strip drops the amount when shipping is always free', () => {
    const truck = DEFAULT_TICKER.items[1].text;
    expect(fillTickerText(truck, '₹2,000')).toBe('Free Shipping on Orders over ₹2,000');
    expect(fillTickerText(truck, null)).toBe('Free Shipping');
    expect(fillTickerText('Free shipping above {freeShipping}!', null)).toBe('Free shipping!');
    expect(fillTickerText('Premium Cotton Fabric', null)).toBe('Premium Cotton Fabric');
  });
});

describe('menu links to hidden collections', () => {
  const link = (title: string, url: string, items: SiteMenuItem[] = []): SiteMenuItem => ({ title, url, items });
  const menus = {
    header: [link('Beach', '/collections/beach'), link('Shop', '/collections/beach', [link('Safari', '/collections/safari')]), link('Journal', '/journal')],
    footer: [link('A', '/shop', [link('Beach', '/collections/beach?x=1'), link('Best', '/collections/best-sellers'), link('Safari', '/collections/safari')]), link('B', '/x', [link('Beach', '/collections/beach')])],
  };
  it('are left out, with nothing empty left behind', () => {
    const m = withoutHiddenCollections(menus, new Set(['safari']));
    expect(m.header.map((i) => [i.title, i.url])).toEqual([['Shop', '/collections/safari'], ['Journal', '/journal']]);
    expect(m.footer.map((c) => c.items.map((i) => i.title))).toEqual([['Best', 'Safari']]);
  });
  it('are all kept when the store could not be read', () => {
    expect(withoutHiddenCollections(menus, null)).toBe(menus);
  });
});

describe('texts and the About banner', () => {
  it('settings saved before these existed keep the original texts', () => {
    const s = mergeSiteSettings({ rules: {} });
    expect(s.texts).toEqual(DEFAULT_SITE_SETTINGS.texts);
    expect(pageBanner(s.banners, 'about')).toEqual({ title: '', text: 'Where wanderlust meets timeless design', image: '/About-us.jpg' });
  });
  it('an emptied text stays empty, so the website hides it', () => {
    const s = mergeSiteSettings({ texts: { footer: '', badges: ['A', '', 'C', 'D'] } });
    expect(s.texts).toEqual({ footer: '', badges: ['A', '', 'C', 'D'] });
  });
});

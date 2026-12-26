import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SITE_SETTINGS, SITE_SETTINGS_SCHEMA, mergeSiteSettings, policyInfo, siteInfo } from '@/lib/settings/site-settings';
import { DEFAULT_PAGE_BANNERS, PAGE_BANNERS, PAGE_BANNER_KEYS, bannerBackground, cssImage, pageBanner } from '@/lib/settings/page-banners';
import { changeSiteSettings, getSiteSettings } from '@/lib/settings/server';
import { isHostedImage } from '@/lib/content/links';
import { defaultPageText } from '@/lib/content/default-pages';
import { failedPaymentMessage } from '@/lib/checkout/paymentMessages';

const cookie = { value: '1' };
let demo = false;
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (n: string) => (demo && n === 'nomadica_admin_demo' ? cookie : undefined), set: () => {} }) }));
vi.mock('next/cache', () => ({ updateTag: () => {} }));
const loadServerCart = vi.fn();
vi.mock('@/lib/checkout/serverCart', async (original) => ({ ...(await original<object>()), loadServerCart: () => loadServerCart() }));

const { saveAppearance, saveSiteSettings } = await import('@/app/admin/settings-actions');
const { POST } = await import('@/app/api/checkout/route');

const uploaded = 'https://abc123.supabase.co/storage/v1/object/public/site-media/home/x.png';
const appearance = () => structuredClone({ brand: DEFAULT_SITE_SETTINGS.brand, announcement: DEFAULT_SITE_SETTINGS.announcement, texts: DEFAULT_SITE_SETTINGS.texts, banners: DEFAULT_PAGE_BANNERS });

beforeEach(async () => {
  for (const k of ['SHOPIFY_APP_URL', 'SHOPIFY_ADMIN_SHOP', 'SHOPIFY_ADMIN_ACCESS_TOKEN', 'SHOPIFY_CLIENT_ID', 'SHOPIFY_CLIENT_SECRET', 'NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN']) vi.stubEnv(k, '');
  demo = true;
  loadServerCart.mockReset();
  await changeSiteSettings(() => DEFAULT_SITE_SETTINGS);
});

describe('page banners', () => {
  it('covers every page, and settings saved before this existed keep the original look', () => {
    expect(PAGE_BANNERS.map((p) => p.key)).toEqual([...PAGE_BANNER_KEYS]);
    const old = mergeSiteSettings({ rules: {} });
    expect(old).toEqual(DEFAULT_SITE_SETTINGS);
    expect(pageBanner(old.banners, 'shop')).toEqual({ title: 'All Products', text: 'Explore', image: '/shop-header.jpg' });
  });
  it('uses the built-in heading and picture when emptied, but lets text be hidden', () => {
    const banners = { ...DEFAULT_PAGE_BANNERS, journal: { title: '', text: '', image: '' } };
    expect(pageBanner(banners, 'journal')).toEqual({ title: 'Journal', text: '', image: '/journal-banner.jpg' });
  });
  it('one broken banner never resets the others', () => {
    const { banners } = mergeSiteSettings({ banners: { shop: { image: 'javascript:x' }, journal: { title: 'Stories' } } });
    expect(banners.shop).toEqual(DEFAULT_PAGE_BANNERS.shop);
    expect(banners.journal).toEqual({ ...DEFAULT_PAGE_BANNERS.journal, title: 'Stories' });
  });
  it('lightens uploaded pictures so the heading stays readable', () => {
    expect(bannerBackground(DEFAULT_PAGE_BANNERS, 'shop')).toBe('url("/shop-header.jpg")');
    expect(bannerBackground({ ...DEFAULT_PAGE_BANNERS, shop: { ...DEFAULT_PAGE_BANNERS.shop, image: uploaded } }, 'shop')).toMatch(/^linear-gradient/);
  });
  it('only takes pictures the site can show, and quotes them safely', () => {
    for (const ok of ['/a b.jpg', uploaded, 'https://cdn.shopify.com/s/files/x.png']) expect(isHostedImage(ok)).toBe(true);
    for (const bad of ['//evil.com/x.png', 'http://cdn.shopify.com/x', 'https://evil.com/x.png', 'https://abc.supabase.co/other', 'data:image/png;base64,x', '']) expect(isHostedImage(bad)).toBe(false);
    expect(cssImage('/a".jpg')).toBe('url("/a\\".jpg")');
  });
});

describe('saving', () => {
  it('each form changes only its own part', async () => {
    await changeSiteSettings((s) => ({ ...s, stock: { soldOut: 'hide' }, payments: { cod: false } }));
    const a = appearance();
    a.brand.headerLogo = uploaded;
    a.announcement = { on: true, text: 'Sale', link: '/shop' };
    expect(await saveAppearance({ ...a, payments: { cod: true } })).toEqual({ ok: true });
    let s = await getSiteSettings();
    expect([s.brand.headerLogo, s.announcement.text, s.stock.soldOut, s.payments.cod]).toEqual([uploaded, 'Sale', 'hide', false]);

    const { contact, rules, collectionOrder } = DEFAULT_SITE_SETTINGS;
    expect(await saveSiteSettings({ contact, rules, collectionOrder, payments: { cod: true } })).toEqual({ ok: true });
    s = await getSiteSettings();
    expect([s.brand.headerLogo, s.announcement.text, s.stock.soldOut, s.payments.cod]).toEqual([uploaded, 'Sale', 'hide', true]);
  });
  it('refuses an empty announcement, unsafe links and signed-out people', async () => {
    const a = appearance();
    expect((await saveAppearance({ ...a, announcement: { on: true, text: ' ', link: '' } })).ok).toBe(false);
    expect((await saveAppearance({ ...a, announcement: { on: true, text: 'x', link: 'javascript:alert(1)' } })).ok).toBe(false);
    demo = false;
    expect((await saveAppearance(a)).ok).toBe(false);
  });
});

describe('cash on delivery switch', () => {
  const order = () => POST(new Request('http://localhost/api/checkout', { method: 'POST', body: JSON.stringify({ action: 'cod', cartId: 'c', email: 'a@b.co', firstName: 'A', lastName: 'B', address1: '1 Street', city: 'Chennai', province: 'TN', zip: '600001', phone: '9876543210' }) }) as never);
  it('the server refuses the order when it is off, whatever the browser sends', async () => {
    await changeSiteSettings((s) => ({ ...s, payments: { cod: false } }));
    const res = await order();
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/pay online/);
    expect(loadServerCart).not.toHaveBeenCalled();
  });
  it('goes on to the bag when it is on', async () => {
    loadServerCart.mockRejectedValue(new Error('stop here'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await order();
    expect(loadServerCart).toHaveBeenCalled();
  });
  it('built-in texts follow it', () => {
    const faq = (cod: boolean) => {
      const s = SITE_SETTINGS_SCHEMA.parse({ ...DEFAULT_SITE_SETTINGS, payments: { cod } });
      return defaultPageText('faq', { site: siteInfo(s), policy: policyInfo(s) });
    };
    expect(faq(true)).toContain('Yes, cash on delivery is available');
    expect(faq(false)).toContain('No, cash on delivery isn’t available');
    expect(faq(false)).not.toContain('and cash on delivery');
    expect(failedPaymentMessage(null, false)).not.toMatch(/cash/i);
  });
});

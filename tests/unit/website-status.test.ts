import { describe, expect, it } from 'vitest';
import { websiteStatus } from '@/lib/content/website-status';
import { DEFAULT_SITE_SETTINGS } from '@/lib/settings/site-settings';

const content = { sections: 16, hiddenSections: 2, videos: 1 };
const get = (over: Partial<Parameters<typeof websiteStatus>[0]> = {}) =>
  Object.fromEntries(websiteStatus({ settings: DEFAULT_SITE_SETTINGS, content, outOfStock: 0, ...over }).map((s) => [s.key, s]));

describe('website status on the dashboard', () => {
  it('describes the original website', () => {
    const s = get();
    expect([s.home.value, s.home.note, s.videos.value]).toEqual(['14 sections showing', '2 hidden', '1 video']);
    expect([s.announcement.value, s.look.value, s.stock.value, s.payments.value]).toEqual(['Off', 'Original look', 'Nothing sold out', 'Online + cash']);
  });
  it('follows every saved change', () => {
    const settings = structuredClone(DEFAULT_SITE_SETTINGS);
    settings.announcement = { on: true, text: 'Sale', link: '' };
    settings.brand.headerLogo = '/x.png';
    settings.banners.shop.title = 'Everything';
    settings.banners.journal.title = ''; // empty shows the original heading
    settings.stock.soldOut = 'hide';
    settings.payments.cod = false;
    settings.rules.shippingFee = 0;
    const s = get({ settings, outOfStock: 3 });
    expect([s.announcement.value, s.announcement.note, s.look.value]).toEqual(['On', 'Sale', '2 changed']);
    expect([s.stock.value, s.stock.note, s.stock.attention]).toEqual(['3 products', 'Hidden from the website', true]);
    expect([s.payments.value, s.shipping.value]).toEqual(['Online only', 'Free shipping']);
  });
  it('never invents a number that could not be loaded', () => {
    const s = get({ content: null, outOfStock: null });
    expect([s.home.value, s.stock.value, s.videos.value]).toEqual(['Sections and banners', 'Open to see stock', 'Travel videos']);
    expect(s.stock.attention).toBe(false);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_ABOUT, DEFAULT_HOME_SECTIONS, DEFAULT_JOURNEY_BANNER, DEFAULT_TICKER, NEW_SECTION_DATA, SECTION_INFO, SECTION_TYPES,
  fillTickerText, parseSectionData, rowLimit, toSection,
} from '@/lib/content/sections';
import { isSafeHref, safeHref, youTubeId } from '@/lib/content/links';
import { getPageSections, getTravelVideos } from '@/lib/content/read';
import { supabaseConfig } from '@/lib/content/supabase-public';
import { bentoPlan } from '@/components/home/ProductLayoutSection';

// Not signed in to the demo: the website reads the real content.
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));

describe('links', () => {
  it('accepts site paths and https links only', () => {
    expect(isSafeHref('/shop')).toBe(true);
    expect(isSafeHref('https://instagram.com/nomadica')).toBe(true);
    expect(isSafeHref('//evil.com')).toBe(false);
    expect(isSafeHref('javascript:alert(1)')).toBe(false);
    expect(isSafeHref('http://insecure.com')).toBe(false);
    expect(safeHref('javascript:alert(1)')).toBe('/shop');
  });

  it('reads YouTube ids from every common link form', () => {
    expect(youTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youTubeId('https://youtube.com/shorts/dQw4w9WgXcQ?feature=share')).toBe('dQw4w9WgXcQ');
    expect(youTubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youTubeId('https://vimeo.com/123')).toBeNull();
  });
});

describe('section schemas', () => {
  it('accepts a complete image banner', () => {
    const r = parseSectionData('image_banner', { image: 'https://x.supabase.co/a.jpg', alt: '', label: 'Shop', href: '/shop', aspect: 'wide' });
    expect(r.ok).toBe(true);
  });

  it('rejects a missing image, a bad link and a non-YouTube video', () => {
    expect(parseSectionData('image_banner', { image: '', alt: '', label: 'Shop', href: '/shop', aspect: 'wide' }).ok).toBe(false);
    expect(parseSectionData('image_banner', { image: '/a.jpg', alt: '', label: 'Shop', href: 'javascript:x', aspect: 'wide' }).ok).toBe(false);
    expect(parseSectionData('video_row', { title: 'Films', videos: [{ url: 'https://vimeo.com/1', title: '' }] }).ok).toBe(false);
  });

  it('rejects unknown types and a grid with one tile', () => {
    expect(parseSectionData('popup', {}).ok).toBe(false);
    expect(parseSectionData('image_grid', { title: '', tiles: [{ image: '/a.jpg', alt: '', caption: '', href: '/shop' }] }).ok).toBe(false);
  });

  it('has an empty template for every type', () => {
    for (const t of SECTION_TYPES) expect(NEW_SECTION_DATA[t]).toBeDefined();
  });

  it('skips database rows that do not match their schema', () => {
    expect(toSection({ id: '1', type: 'image_banner', position: 1, is_active: true, data: { image: '' } })).toBeNull();
    expect(toSection({ id: '2', type: 'about', position: 1, is_active: true, data: {} })?.type).toBe('about');
  });

  it('reads blocks saved before they were editable (`{}`) as today\'s content', () => {
    expect(toSection({ id: '3', type: 'ticker', position: 1, is_active: true, data: {} })?.data).toEqual(DEFAULT_TICKER);
    expect(toSection({ id: '4', type: 'about', position: 1, is_active: true, data: {} })?.data).toEqual(DEFAULT_ABOUT);
    expect(toSection({ id: '5', type: 'journey_banner', position: 1, is_active: true, data: {} })?.data).toEqual(DEFAULT_JOURNEY_BANNER);
    expect(toSection({ id: '6', type: 'about', position: 1, is_active: true, data: { heading: 'Our story' } })?.data).toEqual({ ...DEFAULT_ABOUT, heading: 'Our story' });
  });

  it('defaults are today\'s hardcoded content', () => {
    expect(DEFAULT_TICKER.items.map((i) => i.text)).toEqual(['Premium Cotton Fabric', 'Free Shipping on Orders over {freeShipping}', 'Designed for Travellers']);
    expect(fillTickerText(DEFAULT_TICKER.items[1].text, '₹2,000')).toBe('Free Shipping on Orders over ₹2,000');
    expect(DEFAULT_ABOUT.image).toBe('/About-us.jpg');
    expect(DEFAULT_ABOUT.paragraphs[1]).toContain(DEFAULT_ABOUT.linkText);
    expect(DEFAULT_JOURNEY_BANNER).toMatchObject({ heading: 'Start Your Journey', image: '/paddy-img.jpg', buttonHref: '/shop' });
    for (const t of ['ticker', 'about', 'journey_banner'] as const) {
      expect(SECTION_INFO[t].editable).toBe(true);
      expect(parseSectionData(t, NEW_SECTION_DATA[t]).ok).toBe(true);
    }
    expect(SECTION_INFO.testimonials.editable).toBe(false);
    expect(SECTION_INFO.journal.editable).toBe(false);
  });

  it('checks the editable blocks', () => {
    const item = { icon: 'truck', text: 'Fast delivery' };
    expect(parseSectionData('ticker', { items: [item] }).ok).toBe(false);
    expect(parseSectionData('ticker', { items: [item, { icon: 'rocket', text: 'x' }] }).ok).toBe(false);
    expect(parseSectionData('ticker', { items: [item, { text: 'x'.repeat(61) }] }).ok).toBe(false);
    expect(parseSectionData('ticker', { items: [item, { text: 'No icon' }] }).ok).toBe(true);
    expect(parseSectionData('about', { ...DEFAULT_ABOUT, buttonHref: 'javascript:alert(1)' }).ok).toBe(false);
    expect(parseSectionData('about', { ...DEFAULT_ABOUT, image: 'http://x.com/a.jpg' }).ok).toBe(false);
    expect(parseSectionData('journey_banner', { ...DEFAULT_JOURNEY_BANNER, heading: '' }).ok).toBe(false);
    expect(parseSectionData('journey_banner', { ...DEFAULT_JOURNEY_BANNER, buttonText: '', buttonHref: '' }).ok).toBe(true);
  });

  it('default layout is valid and matches today\'s home page order', () => {
    for (const s of DEFAULT_HOME_SECTIONS) expect(parseSectionData(s.type, s.data).ok).toBe(true);
    expect(DEFAULT_HOME_SECTIONS.map((s) => s.type)).toEqual([
      'hero_slider', 'collections_grid', 'product_row', 'product_row', 'image_banner', 'ticker',
      'product_row', 'product_row', 'testimonials', 'product_row', 'product_row', 'image_banner',
      'product_row', 'journal', 'about', 'journey_banner',
    ]);
  });
});

describe('reading content', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    vi.unstubAllGlobals();
  });

  it('reads the built-in Supabase project in production when the settings are missing', async () => {
    // In development the demo dashboard's memory is used instead (tests/unit/demo-catalog.test.ts).
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    // One setting alone must not be mixed with a built-in value.
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'other-project-key');
    const fetchMock = vi.fn().mockImplementation(async () => new Response('[]'));
    vi.stubGlobal('fetch', fetchMock);
    try {
      expect(await getPageSections('home')).toBe(DEFAULT_HOME_SECTIONS);
      expect(await getTravelVideos()).toBeNull();
      const [url, init] = fetchMock.mock.calls[0];
      expect(String(url)).toMatch(/^https:\/\/[a-z]{20}\.supabase\.co\/rest\/v1\/sections/);
      expect(init.headers.apikey).toMatch(/^sb_publishable_/); // Never the secret key.
      expect(init.next.revalidate).toBe(60);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('has no built-in connection outside production', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
    expect(supabaseConfig()).toBeNull();
    vi.unstubAllEnvs();
  });

  it('falls back when the request fails or returns nothing', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://demo.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await getPageSections('home')).toBe(DEFAULT_HOME_SECTIONS);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]')));
    expect(await getPageSections('home')).toBe(DEFAULT_HOME_SECTIONS);
  });

  it('returns saved sections in order, tagged so saves refresh them', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://demo.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
    const rows = [
      { id: 'a', type: 'text_block', position: 10, is_active: true, data: { heading: 'Hello', body: '', buttonText: '', buttonHref: '', align: 'center' } },
      { id: 'b', type: 'about', position: 20, is_active: true, data: {} },
    ];
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(rows)));
    vi.stubGlobal('fetch', fetchMock);
    const sections = await getPageSections('home');
    expect(sections.map((s) => s.id)).toEqual(['a', 'b']);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('is_active=eq.true');
    expect(init.next.tags).toContain('content:home');
  });

  it('turns saved videos into ids and skips bad links', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://demo.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
    const rows = [
      { youtube_url: 'https://youtu.be/dQw4w9WgXcQ', title: 'Ladakh', channel_name: '' },
      { youtube_url: 'not a link', title: 'x', channel_name: 'y' },
    ];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(rows))));
    expect(await getTravelVideos()).toEqual([{ videoId: 'dQw4w9WgXcQ', title: 'Ladakh', channelTitle: 'Nomadica' }]);
  });
});

describe('product sections', () => {
  const base = { title: '', background: 'white', backgroundImage: '' };
  const id = (n: number) => `gid://shopify/Product/${n}`;

  it('keeps hand-picked products in order with a layout', () => {
    const r = parseSectionData('product_row', { ...base, source: 'picked', productIds: [id(3), id(1)], layout: 'bento' });
    expect(r.ok && r.data).toMatchObject({ source: 'picked', productIds: [id(3), id(1)], layout: 'bento' });
  });

  it('needs at least one product when hand-picking', () => {
    expect(parseSectionData('product_row', { ...base, source: 'picked', productIds: [] }).ok).toBe(false);
  });

  it('refuses ids that are not Shopify products and unknown layouts', () => {
    expect(parseSectionData('product_row', { ...base, source: 'picked', productIds: ['javascript:1'] }).ok).toBe(false);
    expect(parseSectionData('product_row', { ...base, source: 'new', layout: 'carousel3d' }).ok).toBe(false);
  });

  it('still reads rows saved before layouts existed, as a scroll row', () => {
    const r = parseSectionData('product_row', { ...base, source: 'new' });
    expect(r.ok && (r.data as { layout?: string }).layout).toBeUndefined();
  });

  it('shows the chosen number of products, else 8 (collections 5, as before)', () => {
    expect(rowLimit({ source: 'new' })).toBe(8);
    expect(rowLimit({ source: 'collection' })).toBe(5);
    expect(rowLimit({ source: 'best', limit: 12 })).toBe(12);
  });
});

describe('bento layout', () => {
  // Cells each item takes on a 4-column computer screen.
  const cells = (cls: string) => (cls.includes('pls-big') ? 4 : (cls.includes('pls-c4') ? 4 : cls.includes('pls-c2') ? 2 : 1) * (cls.includes('pls-r2') ? 2 : 1));
  it('fills every row, whatever the number of products', () => {
    for (let n = 2; n <= 24; n++) {
      const plan = bentoPlan(n);
      expect(plan).toHaveLength(n);
      expect(plan.reduce((sum, p) => sum + cells(p.cls), 0) % 4).toBe(0);
    }
  });
});

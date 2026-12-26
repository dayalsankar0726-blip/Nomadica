// lib/content/sections.ts
//
// The home page is an ordered list of sections that staff edit in /admin. Each section has
// a type and a `data` object whose shape depends on the type. The schemas here are the only
// place that shape is defined: the admin forms, the server actions and the public renderer
// all use them.
import { z } from 'zod';
import { isImageUrl, isSafeHref, youTubeId } from './links';

const text = (max: number) => z.string().trim().max(max);
const required = (max: number, label: string) => z.string().trim().min(1, `${label} is required`).max(max);
const href = z.string().trim().max(500).refine(isSafeHref, 'Use a link that starts with / or https://');
const image = z.string().trim().max(1000).refine(isImageUrl, 'Upload an image');
const optionalImage = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === '' || isImageUrl(v), 'Upload an image')
  .optional();
const youtube = z.string().trim().max(300).refine((v) => youTubeId(v) !== null, 'Paste a YouTube link');
const optionalHref = z.string().trim().max(500).refine((v) => v === '' || isSafeHref(v), 'Use a link that starts with / or https://');

/** Icons the highlights strip can show next to each item. */
/** Ready-made layouts for a product section. */
export const PRODUCT_LAYOUTS = ['scroll', 'grid', 'bento', 'spotlight'] as const;
export type ProductLayout = (typeof PRODUCT_LAYOUTS)[number];
export const MAX_PICKED = 24;
/**
 * How many products each layout can hold. The admin chooses one of these and must fill every
 * spot before the section can go on the website.
 */
export const LAYOUT_SPOTS: Record<ProductLayout, number[]> = {
  scroll: [4, 6, 8, 10, 12],
  grid: [4, 8, 12],
  bento: [5, 6, 9],
  spotlight: [3, 4, 5],
};
/** The number of spots for a layout nearest to `wanted` (the next size up, else the largest). */
export function spotsFor(layout: ProductLayout, wanted: number): number {
  const sizes = LAYOUT_SPOTS[layout];
  return sizes.find((n) => n >= wanted) ?? sizes[sizes.length - 1];
}
/** Products an automatic row shows when no number was chosen. */
export const DEFAULT_ROW_LIMIT = 8;
/** How many products an automatic row shows: the chosen number, else 8 (collections: 5, as before). */
export function rowLimit(d: { source: string; limit?: number }): number {
  return d.limit ?? (d.source === 'collection' ? 5 : DEFAULT_ROW_LIMIT);
}

export const TICKER_ICONS = ['none', 'shirt', 'truck', 'compass'] as const;
/** In ticker text, replaced by the saved free-shipping amount (e.g. ₹2,000). */
export const FREE_SHIPPING_TOKEN = '{freeShipping}';

// What the fixed blocks showed before they became editable. Old rows saved as `{}` read
// these, so the site looks the same until someone edits the block.
export const DEFAULT_TICKER = {
  items: [
    { icon: 'shirt', text: 'Premium Cotton Fabric' },
    { icon: 'truck', text: `Free Shipping on Orders over ${FREE_SHIPPING_TOKEN}` },
    { icon: 'compass', text: 'Designed for Travellers' },
  ],
} satisfies { items: { icon: (typeof TICKER_ICONS)[number]; text: string }[] };

export const DEFAULT_ABOUT = {
  heading: 'About Nomadica',
  paragraphs: [
    'Born from a passion for travel and timeless design, Nomadica celebrates the spirit of exploration through premium apparel. Each piece is thoughtfully crafted to reflect the beauty of destinations, wildlife, and adventures that inspire us to wander.',
    'We believe in quality over quantity, sustainability over fast fashion, and designs that tell stories.',
  ],
  linkText: 'sustainability over fast fashion',
  linkHref: '/brand/sustainability',
  features: [
    { title: 'Premium Quality', text: 'Soft, durable fabrics that feel as good as they look' },
    { title: 'Unique Designs', text: 'Original artwork celebrating travel and adventure' },
  ],
  image: '/About-us.jpg',
  imageAlt: '',
  buttonText: 'Learn more about us',
  buttonHref: '/brand/about',
};

export const DEFAULT_JOURNEY_BANNER = {
  heading: 'Start Your Journey',
  text: 'Travel-inspired apparel for every journey',
  image: '/paddy-img.jpg',
  imageAlt: '',
  buttonText: 'Shop the collection',
  buttonHref: '/shop',
};

const copy = <T,>(v: T) => () => structuredClone(v);

export const SECTION_SCHEMAS = {
  hero_slider: z.object({
    slides: z
      .array(
        z.object({
          image,
          mobileImage: optionalImage,
          alt: text(200),
          title: text(160),
          href,
        }),
      )
      .min(1, 'Add at least one slide')
      .max(8),
  }),
  image_banner: z.object({
    image,
    mobileImage: optionalImage,
    alt: text(200),
    label: required(160, 'Banner title'),
    href,
    aspect: z.enum(['hero', 'wide', 'strip']),
  }),
  image_grid: z.object({
    title: text(120),
    tiles: z
      .array(z.object({ image, alt: text(200), caption: text(80), href }))
      .min(2, 'Add at least two tiles')
      .max(4),
  }),
  product_row: z
    .object({
      /** Empty for a collection row = use the collection's own title from Shopify. */
      title: text(80),
      /** new / best / collection fill themselves; picked = the products chosen in productIds. */
      source: z.enum(['new', 'best', 'collection', 'picked']),
      /** Shopify collection handle. Empty with `collectionSlot` = the nth collection in the home order. */
      collectionHandle: text(120).optional(),
      collectionSlot: z.number().int().min(0).max(20).optional(),
      /** Hand-picked Shopify product ids, in the order shown. */
      productIds: z.array(z.string().trim().regex(/^gid:\/\/shopify\/Product\/\d{1,20}$/, 'Pick products from the list')).max(MAX_PICKED, `Pick up to ${MAX_PICKED} products`).optional(),
      /** How the products are laid out; missing (older rows) = scroll. */
      layout: z.enum(PRODUCT_LAYOUTS).optional(),
      /** How many hand-picked products the section holds; missing in rows saved before this existed. */
      spots: z.number().int().min(1).max(MAX_PICKED).optional(),
      /** How many products an automatic row shows; missing = 8. */
      limit: z.number().int().min(2).max(MAX_PICKED).optional(),
      background: z.enum(['sand', 'white', 'image']),
      backgroundImage: optionalImage,
    })
    .refine((d) => d.source !== 'picked' || (d.productIds?.length ?? 0) > 0, { message: 'Pick at least one product', path: ['productIds'] }),
  collections_grid: z.object({
    /** Heading above the cards; empty = "Discover by Collections". */
    title: text(120).optional(),
    /** Background behind the cards; empty = the world map. */
    backgroundImage: optionalImage,
    /** Shopify collection handles in display order; empty = every collection in the usual order. */
    handles: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  }),
  text_block: z.object({
    heading: required(120, 'Heading'),
    body: text(1200),
    buttonText: text(40),
    buttonHref: z.string().trim().max(500).refine((v) => v === '' || isSafeHref(v), 'Use a link that starts with / or https://'),
    align: z.enum(['left', 'center']),
  }),
  video_row: z.object({
    title: required(80, 'Title'),
    videos: z.array(z.object({ url: youtube, title: text(120) })).min(1, 'Add at least one video').max(8),
  }),
  ticker: z.object({
    items: z
      .array(
        z.object({
          icon: z.enum(TICKER_ICONS).default('none'),
          text: z.string().trim().min(1, 'Every highlight needs text').max(60, 'Keep each highlight under 60 characters'),
        }),
      )
      .min(2, 'Add at least two highlights')
      .max(8, 'Use at most 8 highlights')
      .default(copy(DEFAULT_TICKER.items)),
  }),
  testimonials: z.object({}),
  journal: z.object({}),
  about: z.object({
    heading: required(80, 'Heading').default(DEFAULT_ABOUT.heading),
    paragraphs: z.array(text(800)).min(1, 'Add some text').max(4, 'Use at most 4 paragraphs').default(copy(DEFAULT_ABOUT.paragraphs)),
    /** Words inside the text that become a link (first match only); empty = no link. */
    linkText: text(80).default(DEFAULT_ABOUT.linkText),
    linkHref: optionalHref.default(DEFAULT_ABOUT.linkHref),
    features: z
      .array(z.object({ title: required(60, 'Point title'), text: text(160) }))
      .max(4, 'Use at most 4 key points')
      .default(copy(DEFAULT_ABOUT.features)),
    image: image.default(DEFAULT_ABOUT.image),
    imageAlt: text(200).default(DEFAULT_ABOUT.imageAlt),
    buttonText: text(40).default(DEFAULT_ABOUT.buttonText),
    buttonHref: optionalHref.default(DEFAULT_ABOUT.buttonHref),
  }),
  journey_banner: z.object({
    heading: required(80, 'Heading').default(DEFAULT_JOURNEY_BANNER.heading),
    text: text(200).default(DEFAULT_JOURNEY_BANNER.text),
    image: image.default(DEFAULT_JOURNEY_BANNER.image),
    imageAlt: text(200).default(DEFAULT_JOURNEY_BANNER.imageAlt),
    buttonText: text(40).default(DEFAULT_JOURNEY_BANNER.buttonText),
    buttonHref: optionalHref.default(DEFAULT_JOURNEY_BANNER.buttonHref),
  }),
} as const;

export type SectionType = keyof typeof SECTION_SCHEMAS;
export type SectionData<T extends SectionType = SectionType> = z.infer<(typeof SECTION_SCHEMAS)[T]>;

export interface Section<T extends SectionType = SectionType> {
  id: string;
  type: T;
  position: number;
  isActive: boolean;
  data: SectionData<T>;
}

export const SECTION_TYPES = Object.keys(SECTION_SCHEMAS) as SectionType[];

/** Names and help text for the admin's "Add section" picker. */
export const SECTION_INFO: Record<SectionType, { label: string; help: string; editable: boolean }> = {
  hero_slider: { label: 'Hero slideshow', help: 'Large slides at the top of the page.', editable: true },
  image_banner: { label: 'Image banner', help: 'One wide image with a link.', editable: true },
  image_grid: { label: 'Image grid', help: '2 to 4 images side by side, each with a link.', editable: true },
  product_row: { label: 'Products', help: 'Choose one of 4 models, then fill it with products.', editable: true },
  collections_grid: { label: 'Collections', help: 'The "Discover by Collections" cards: heading, background and which collections show.', editable: true },
  text_block: { label: 'Text', help: 'A heading, a paragraph and an optional button.', editable: true },
  video_row: { label: 'Videos', help: 'A row of YouTube videos.', editable: true },
  ticker: { label: 'Highlights strip', help: 'The scrolling strip of short brand highlights.', editable: true },
  testimonials: { label: 'Reviews', help: 'Customer reviews (shown once real reviews are connected).', editable: false },
  journal: { label: 'Latest articles', help: 'The three newest blog posts.', editable: false },
  about: { label: 'About Nomadica', help: 'The brand story block: picture, text, key points and a button.', editable: true },
  journey_banner: { label: 'Journey banner', help: 'The closing banner: picture, heading, line of text and a button.', editable: true },
};

/** Empty data for a new section of each type, used by "Add section". */
export const NEW_SECTION_DATA: { [T in SectionType]: SectionData<T> } = {
  hero_slider: { slides: [{ image: '', mobileImage: '', alt: '', title: '', href: '/shop' }] },
  image_banner: { image: '', mobileImage: '', alt: '', label: '', href: '/shop', aspect: 'wide' },
  image_grid: {
    title: '',
    tiles: [
      { image: '', alt: '', caption: '', href: '/shop' },
      { image: '', alt: '', caption: '', href: '/shop' },
    ],
  },
  product_row: { title: '', source: 'picked', collectionHandle: '', productIds: [], layout: 'grid', spots: 4, background: 'white', backgroundImage: '' },
  collections_grid: { title: '', backgroundImage: '', handles: [] },
  text_block: { heading: '', body: '', buttonText: '', buttonHref: '', align: 'center' },
  video_row: { title: '', videos: [{ url: '', title: '' }] },
  ticker: structuredClone(DEFAULT_TICKER),
  testimonials: {},
  journal: {},
  about: structuredClone(DEFAULT_ABOUT),
  journey_banner: structuredClone(DEFAULT_JOURNEY_BANNER),
};

/** Validates `data` for `type`. Returns the cleaned data or the first error message. */
export function parseSectionData(type: string, data: unknown):
  | { ok: true; type: SectionType; data: SectionData }
  | { ok: false; error: string } {
  if (!(SECTION_TYPES as string[]).includes(type)) return { ok: false, error: 'Unknown section type' };
  const result = SECTION_SCHEMAS[type as SectionType].safeParse(data);
  if (!result.success) return { ok: false, error: result.error.issues[0]?.message ?? 'Check the fields' };
  return { ok: true, type: type as SectionType, data: result.data };
}

/** Why a products section can't go on the website yet, or null when every spot is filled. */
export function spotsProblem(type: string, data: unknown): string | null {
  const d = data as { source?: string; spots?: number; productIds?: string[] };
  if (type !== 'product_row' || d.source !== 'picked' || !d.spots) return null;
  const missing = d.spots - (d.productIds?.length ?? 0);
  if (missing === 0) return null;
  const n = Math.abs(missing);
  return missing > 0
    ? `Select ${n} more product${n === 1 ? '' : 's'}: this section needs exactly ${d.spots}.`
    : `Remove ${n} product${n === 1 ? '' : 's'}: this section needs exactly ${d.spots}.`;
}

/**
 * What may be saved. On the website: complete and valid. As a draft: anything with the right
 * shape, so unfinished work can be kept; it is checked again before it is ever shown.
 */
export function checkSection(type: string, data: unknown, onWebsite: boolean): ReturnType<typeof parseSectionData> {
  const parsed = parseSectionData(type, data);
  if (onWebsite) {
    const problem = parsed.ok ? spotsProblem(type, parsed.data) : null;
    return problem ? { ok: false, error: problem } : parsed;
  }
  if (parsed.ok || !(SECTION_TYPES as string[]).includes(type)) return parsed;
  const template = NEW_SECTION_DATA[type as SectionType] as Record<string, unknown>;
  if (!data || typeof data !== 'object' || JSON.stringify(data).length > 60_000) return parsed;
  const draft = data as Record<string, unknown>;
  const kind = (v: unknown) => (Array.isArray(v) ? 'list' : typeof v);
  for (const key of Object.keys(template)) if (key in draft && kind(draft[key]) !== kind(template[key])) return parsed;
  return { ok: true, type: type as SectionType, data: draft as SectionData };
}

/**
 * Fills in {freeShipping} in highlight text with the given, already formatted, amount. Null =
 * shipping is always free, so "Free shipping on orders over {freeShipping}" reads "Free shipping".
 */
export function fillTickerText(text: string, freeShipping: string | null): string {
  if (freeShipping === null) {
    return text.replace(/(\s+on)?(\s+(all\s+)?orders)?(\s+(over|above|from|of))?\s*\{freeShipping\}(\s*(\+|or more|and above))?/gi, '').trim();
  }
  return text.split(FREE_SHIPPING_TOKEN).join(freeShipping);
}

/**
 * Rows from the database that don't match their schema are skipped, never shown half-broken.
 * Fields added later have defaults, so older rows (e.g. a ticker saved as `{}`) still parse.
 */
export function toSection(row: { id: string; type: string; position: number; is_active: boolean; data: unknown }): Section | null {
  const parsed = parseSectionData(row.type, row.data);
  if (!parsed.ok) return null;
  return { id: row.id, type: parsed.type, position: row.position, isActive: row.is_active, data: parsed.data };
}

const s = <T extends SectionType>(id: string, type: T, data: SectionData<T>): Section =>
  ({ id: `default-${id}`, type, position: 0, isActive: true, data }) as Section;

/**
 * Today's home page, section by section. Used when the database isn't set up or can't be
 * reached, and as the seed for the database (supabase/seed.sql mirrors this list).
 */
export const DEFAULT_HOME_SECTIONS: Section[] = [
  s('hero', 'hero_slider', {
    slides: [
      { image: '/Main Banner 1.jpg', mobileImage: '', alt: 'Three Nomadica travel T-shirts displayed at a riverside campsite beside a vintage camper van', title: 'Wear your journey. Travel-inspired T-shirts', href: '/shop' },
      { image: '/Main Banner 2.jpg', mobileImage: '', alt: 'A traveller in a sun hat looking out over a turquoise bay and a green island', title: 'Travel beyond limits with Nomadica. Apparel for modern explorers', href: '/shop' },
      { image: '/Main Banner 4.jpg', mobileImage: '', alt: 'A glowing igloo under the northern lights in a snowy mountain valley', title: 'Go where others only dream. Apparel for modern explorers', href: '/shop' },
    ],
  }),
  s('collections', 'collections_grid', {}),
  s('new', 'product_row', { title: 'New Arrivals', source: 'new', background: 'sand' }),
  s('best', 'product_row', { title: 'Bestsellers', source: 'best', background: 'white' }),
  s('banner-1', 'image_banner', { image: '/youtube shorts banner 1.jpg', mobileImage: '', alt: '', label: 'Explore the world: every journey tells a story. Read the Nomadica story', href: '/brand/story', aspect: 'wide' }),
  s('ticker', 'ticker', structuredClone(DEFAULT_TICKER)),
  s('collection-1', 'product_row', { title: '', source: 'collection', collectionSlot: 0, background: 'white' }),
  s('collection-2', 'product_row', { title: '', source: 'collection', collectionSlot: 1, background: 'sand' }),
  s('testimonials', 'testimonials', {}),
  s('collection-3', 'product_row', { title: '', source: 'collection', collectionSlot: 2, background: 'white' }),
  s('collection-4', 'product_row', { title: '', source: 'collection', collectionSlot: 3, background: 'image', backgroundImage: '/beach-bg.jpg' }),
  s('banner-2', 'image_banner', { image: '/Home-Banner2.jpg', mobileImage: '', alt: '', label: 'Shop all Nomadica travel apparel', href: '/shop', aspect: 'strip' }),
  s('collection-5', 'product_row', { title: '', source: 'collection', collectionSlot: 4, background: 'white' }),
  s('journal', 'journal', {}),
  s('about', 'about', structuredClone(DEFAULT_ABOUT)),
  s('journey', 'journey_banner', structuredClone(DEFAULT_JOURNEY_BANNER)),
].map((section, i) => ({ ...section, position: (i + 1) * 10 }));

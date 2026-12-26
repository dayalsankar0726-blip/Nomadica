// lib/content/products.ts
//
// Shared types and checks for managing Shopify products from the content admin.
// No server-only imports, so client components can use them.
import { HEX, MAX_LIMITED, type ProductColour } from '@/lib/products/details';
import { z } from 'zod';
import { isImageUrl } from './links';

export type ProductStatus = 'ACTIVE' | 'DRAFT' | 'ARCHIVED';

export interface AdminProductSummary {
  id: string;
  title: string;
  handle: string;
  status: ProductStatus;
  imageUrl: string | null;
  vendor: string;
  /** Shopify's "product type", shown as the category. */
  productType: string;
  /** When the product was first created (ISO time). */
  createdAt: string;
  totalInventory: number;
  variantsCount: number;
  minPrice: string;
  maxPrice: string;
  published: boolean;
}

export interface ProductImage {
  /** Shopify media id for images already on the product; absent for new uploads. */
  id?: string;
  url: string;
  alt: string;
  /** The colour this photo shows; absent = it shows for every colour. */
  colour?: string;
}

export interface ProductOption {
  name: string;
  values: string[];
}

export interface ProductVariantRow {
  /** Shopify variant id; absent for new variants. */
  id?: string;
  /** One value per option, in option order. Empty when the product has no options. */
  options: string[];
  price: string;
  compareAtPrice: string;
  sku: string;
  /** Stock at the store's main location. */
  stock: number;
  /** The stock when the screen was opened or last saved; tells a typed change from a sale. */
  stockWas?: number;
  /** Shopify inventory item id, needed to change stock later. */
  inventoryItemId?: string;
}

export interface AdminProductDetail {
  id: string;
  title: string;
  handle: string;
  description: string;
  status: ProductStatus;
  vendor: string;
  productType: string;
  tags: string[];
  images: ProductImage[];
  options: ProductOption[];
  variants: ProductVariantRow[];
  collectionIds: string[];
  published: boolean;
  /** Shades picked for the colours. */
  colours: ProductColour[];
  /** Size chart id; "" = none; absent = never chosen. */
  sizeChart?: string;
  /** "Only … left" typed by the admin for a product without colours; null = no message. */
  limited: number | null;
  /** When Shopify last saved the product (ISO time). */
  updatedAt: string;
  /** When the product was first created (ISO time). */
  createdAt: string;
}

/** Products made by the print-on-demand app: their sizes, colours and SKUs are managed there. */
export function isPrintOnDemand(p: { vendor: string; tags: string[] }): boolean {
  return /unitee/i.test(p.vendor) || p.tags.some((t) => /unitee/i.test(t));
}

/** What's wrong with a typed price, in words staff understand, or null when it's fine. */
export function priceProblem(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Add a price.';
  if (v.startsWith('-')) return 'A price can’t be below zero.';
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return 'Prices are numbers like 799 or 799.50, without commas or ₹.';
  if (v.split('.')[0].length > 7) return 'That price is too high: the most is ₹99,99,999.';
  return null;
}

const money = z
  .string()
  .trim()
  .superRefine((v, ctx) => {
    const problem = priceProblem(v);
    if (problem) ctx.addIssue({ code: 'custom', message: problem });
  });
const optionalMoney = z.union([z.literal(''), money]);
const plain = (max: number) => z.string().trim().max(max);

export const MAX_OPTIONS = 3;
export const MAX_VARIANTS = 100;
/** Every product needs at least one image: the first is the cover. */
export const MIN_IMAGES = 1;
export const MAX_IMAGES = 20;

const LIMITED_HELP = `“Only … left” needs a whole number from 1 to ${MAX_LIMITED}.`;

const LIMITED = z.number({ error: LIMITED_HELP }).int(LIMITED_HELP).min(1, LIMITED_HELP).max(MAX_LIMITED, LIMITED_HELP).nullable();

export const PRODUCT_INPUT = z
  .object({
    title: plain(255).min(1, 'Title is required.'),
    description: plain(20000),
    descriptionChanged: z.boolean(),
    status: z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']),
    vendor: plain(255),
    productType: plain(255),
    tags: z.array(plain(255).min(1)).max(250),
    images: z
      .array(
        z.object({
          id: z.string().regex(/^gid:\/\/shopify\/\w+\/\d+$/).optional(),
          url: z.string().trim().max(1000).refine(isImageUrl, 'Upload an image'),
          alt: plain(512),
          colour: plain(255).optional(),
        }),
      )
      .min(MIN_IMAGES, 'Add at least one product image. The first one is the cover customers see.')
      .max(MAX_IMAGES, `Up to ${MAX_IMAGES} images per product.`),
    options: z
      .array(
        z.object({
          name: plain(255).min(1, 'Every option needs a name, like Size or Colour.'),
          values: z.array(plain(255).min(1)).min(1, 'Every option needs at least one value.').max(100),
        }),
      )
      .max(MAX_OPTIONS),
    variants: z
      .array(
        z.object({
          id: z.string().regex(/^gid:\/\/shopify\/ProductVariant\/\d+$/).optional(),
          options: z.array(plain(255)),
          price: money,
          compareAtPrice: optionalMoney,
          sku: plain(255),
          // Below zero when more were sold than were in stock; the screen itself only types 0 or more.
          stock: z.number().int().min(-1_000_000).max(1_000_000),
          stockWas: z.number().int().optional(),
          inventoryItemId: z.string().optional(),
        }),
      )
      .min(1, 'A product needs at least one variant.')
      .max(MAX_VARIANTS, `Up to ${MAX_VARIANTS} size/colour combinations can be managed here.`),
    colours: z.array(z.object({ name: plain(255).min(1), hex: z.string().regex(HEX, 'Pick a shade for every colour.'), limited: LIMITED.optional() })).max(100).default([]),
    sizeChart: z.string().max(40).optional(),
    limited: LIMITED.default(null),
    /** Absent = leave it as it is. */
    published: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    const names = v.options.map((o) => o.name.toLowerCase());
    if (new Set(names).size !== names.length) ctx.addIssue({ code: 'custom', message: 'Two options have the same name.', path: ['options'] });
    for (const o of v.options) {
      if (new Set(o.values.map((x) => x.toLowerCase())).size !== o.values.length) {
        ctx.addIssue({ code: 'custom', message: `“${o.name}” has the same value twice.`, path: ['options'] });
      }
    }
    for (const row of v.variants) {
      if (row.options.length !== v.options.length) {
        ctx.addIssue({ code: 'custom', message: 'The variants don’t match the options. Reload and try again.', path: ['variants'] });
        return;
      }
      if (row.compareAtPrice && Number(row.compareAtPrice) <= Number(row.price)) {
        ctx.addIssue({ code: 'custom', message: '“Compare-at price” must be higher than the price (it shows as the old, crossed-out price).', path: ['variants'] });
        return;
      }
    }
    const combos = v.variants.map((r) => r.options.join('\u0000').toLowerCase());
    if (new Set(combos).size !== combos.length) ctx.addIssue({ code: 'custom', message: 'Two variants have the same options.', path: ['variants'] });
  });
/** What gets saved: the form, plus what the form doesn't change (pages are chosen elsewhere). */
export type ProductInput = Omit<z.infer<typeof PRODUCT_INPUT>, 'published'> & { published: boolean; collectionIds: string[] };

/** Every combination of the option values, e.g. Size × Colour. Keeps rows that already exist. */
export function buildVariantRows(options: ProductOption[], existing: ProductVariantRow[], defaults: { price: string }): ProductVariantRow[] {
  const combos = options.reduce<string[][]>(
    (acc, o) => acc.flatMap((prefix) => o.values.map((v) => [...prefix, v])),
    [[]],
  );
  const key = (vals: string[]) => vals.map((v) => v.toLowerCase()).join('\u0000');
  const byKey = new Map(existing.map((r) => [key(r.options), r]));
  const template = existing[0];
  return combos.map(
    (vals) =>
      byKey.get(key(vals)) ?? {
        options: vals,
        price: template?.price || defaults.price,
        compareAtPrice: template?.compareAtPrice ?? '',
        sku: '',
        stock: 0,
      },
  );
}

const rowKey = (vals: string[]) => vals.map((v) => v.trim().toLowerCase()).join('\u0000');
const sameText = (a: string | undefined, b: string | undefined) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

/**
 * Changes the options and rebuilds the rows. A new value is offered with everything already on
 * sale; a combination the admin left out (Red without L) stays out. Adding a first colour to a
 * product that already has sizes keeps each size's price and stock for that colour.
 */
export function changeOptionValues(options: ProductOption[], rows: ProductVariantRow[], next: ProductOption[]): ProductVariantRow[] {
  const was = next.map((o) => options.findIndex((x) => sameText(x.name, o.name)));
  // Rows as they are now, in the new option order. A brand-new option starts at its first value.
  const carried = new Map<string, ProductVariantRow>();
  for (const r of rows) {
    const vals = next.map((o, i) => (was[i] >= 0 ? r.options[was[i]] : o.values[0]));
    if (!carried.has(rowKey(vals))) carried.set(rowKey(vals), { ...r, options: vals });
  }
  const kept = [...carried.values()];
  const isNew = (value: string, i: number) => !kept.some((r) => sameText(r.options[i], value));
  return buildVariantRows(next, kept, { price: rows[0]?.price ?? '' }).filter(({ options: vals }) => {
    if (carried.has(rowKey(vals))) return true;
    const fresh = vals.map(isNew);
    // Add it only when it has a new value, and what it shares with the old rows is really on sale.
    return fresh.includes(true) && kept.some((r) => vals.every((v, i) => fresh[i] || sameText(r.options[i], v)));
  });
}

/** Leaves out values that no row uses any more (the last colour that had XXL was removed). */
export const usedOptions = (options: ProductOption[], rows: ProductVariantRow[]): ProductOption[] =>
  options.map((o, i) => ({ ...o, values: o.values.filter((v) => rows.some((r) => sameText(r.options[i], v))) })).filter((o) => o.values.length);

/** Adds or removes one size for one colour; `at` says where they are in the options. */
export function setColourSize(
  options: ProductOption[], rows: ProductVariantRow[], at: { size: number; colour: number }, size: string, colour: string, on: boolean,
): ProductVariantRow[] {
  const isPair = (r: ProductVariantRow) => sameText(r.options[at.size], size) && sameText(r.options[at.colour], colour);
  if (!on) return rows.filter((r) => !isPair(r));
  const existing = new Set(rows.map((r) => rowKey(r.options)));
  return buildVariantRows(options, rows, { price: rows[0]?.price ?? '' }).filter((r) => existing.has(rowKey(r.options)) || isPair(r));
}

/**
 * The stock to save. Only numbers the admin really changed count: for the others the store's
 * number now stays, so a sale made while the screen was open is never undone. A changed number
 * that no longer starts from the store's number isn't saved either (`stale`).
 */
export function settleStock<T extends ProductVariantRow>(before: Pick<ProductVariantRow, 'id' | 'stock'>[], rows: T[]): { rows: T[]; stale: boolean } {
  const now = new Map(before.filter((v) => v.id).map((v) => [v.id, v.stock]));
  let stale = false;
  const settled = rows.map(({ stockWas, ...row }) => {
    const current = row.id ? now.get(row.id) : undefined;
    if (current === undefined) return { ...row, stock: Math.max(row.stock, 0) } as T;
    if (stockWas === undefined || row.stock === stockWas) return { ...row, stock: stockWas === undefined ? row.stock : current } as T;
    if (current === stockWas) return row as unknown as T;
    stale = true;
    return { ...row, stock: current } as T;
  });
  return { rows: settled, stale };
}

export const isProductGid = (v: unknown): v is string => typeof v === 'string' && /^gid:\/\/shopify\/Product\/\d+$/.test(v);

/** "beach, summer ,  tee" → ["beach", "summer", "tee"] */
export const parseTags = (s: string): string[] => [...new Set(s.split(',').map((t) => t.trim()).filter(Boolean))];

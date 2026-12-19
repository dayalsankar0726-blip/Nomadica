// lib/content/products.ts
//
// Shared types and checks for managing Shopify products from the content admin.
// No server-only imports, so client components can use them.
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
          stock: z.number().int().min(0).max(1_000_000),
          inventoryItemId: z.string().optional(),
        }),
      )
      .min(1, 'A product needs at least one variant.')
      .max(MAX_VARIANTS, `Up to ${MAX_VARIANTS} size/colour combinations can be managed here.`),
    collectionIds: z.array(z.string().regex(/^gid:\/\/shopify\/Collection\/\d+$/)).max(250),
    published: z.boolean(),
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
export type ProductInput = z.infer<typeof PRODUCT_INPUT>;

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

export const isProductGid = (v: unknown): v is string => typeof v === 'string' && /^gid:\/\/shopify\/Product\/\d+$/.test(v);

/** "beach, summer ,  tee" → ["beach", "summer", "tee"] */
export const parseTags = (s: string): string[] => [...new Set(s.split(',').map((t) => t.trim()).filter(Boolean))];

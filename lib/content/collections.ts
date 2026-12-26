// lib/content/collections.ts
//
// Shared types and checks for managing Shopify collections from the content admin.
// No server-only imports here, so client components can use the types and helpers.
import { z } from 'zod';
import { isImageUrl } from './links';

export type CollectionKind = 'manual' | 'smart';

/** A collection as the admin shows it in its list. */
export interface AdminCollectionSummary {
  id: string;
  handle: string;
  title: string;
  imageUrl: string | null;
  productsCount: number;
  published: boolean;
  kind: CollectionKind;
  updatedAt: string;
}

/** A product as the collection editor shows it (picker and selected list). */
export interface AdminProduct {
  id: string;
  title: string;
  imageUrl: string | null;
  status: string;
}

/** A product tag rule of a smart collection ("Product tag is beach"). */
export interface TagRule {
  tag: string;
}

/** One collection with everything the editor needs. */
export interface AdminCollection extends AdminCollectionSummary {
  description: string;
  imageAlt: string;
  /** Manual collections: the products in it (first 250). */
  products: AdminProduct[];
  /** Smart collections: product tag rules, when every rule is a simple "tag is" rule. */
  tagRules: TagRule[];
  matchAll: boolean;
  /**
   * False when which products are in it can't be changed safely from here: a smart collection
   * with rules other than "tag is" (price, type…), or a manual one with over 250 products.
   * Those are changed in Shopify; everything else (title, image, description…) still works.
   */
  membershipEditableHere: boolean;
}

const plain = (max: number) => z.string().trim().max(max);

/** What the collection editor sends to the server. */
export const COLLECTION_INPUT = z
  .object({
    title: plain(255).min(1, 'Title is required.'),
    /** Plain text. Only sent to Shopify when it changed, so Shopify formatting survives. */
    description: plain(5000),
    descriptionChanged: z.boolean(),
    imageUrl: z.string().trim().max(1000).refine((v) => v === '' || isImageUrl(v), 'Upload an image or leave it empty.'),
    imageAlt: plain(255),
    published: z.boolean(),
    kind: z.enum(['manual', 'smart']),
    productIds: z.array(z.string().regex(/^gid:\/\/shopify\/Product\/\d+$/)).max(1000),
    tagRules: z.array(z.object({ tag: plain(255).min(1, 'Every rule needs a tag.') })).max(60),
    matchAll: z.boolean(),
  })
  .refine((v) => v.kind === 'manual' || v.tagRules.length > 0, {
    message: 'Add at least one tag rule, or switch to choosing products by hand.',
    path: ['tagRules'],
  });
export type CollectionInput = z.infer<typeof COLLECTION_INPUT>;

/** Plain text to simple HTML paragraphs for Shopify's description. */
export function textToHtml(text: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** Shopify's description HTML to plain text for the editor. */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const isCollectionGid = (v: unknown): v is string => typeof v === 'string' && /^gid:\/\/shopify\/Collection\/\d+$/.test(v);

// lib/products/details.ts
//
// What the dashboard adds to a product beyond Shopify's own fields: the shade of each colour,
// which photos belong to which colour, the size chart, and the "Only 3 left" number. Saved as
// one JSON metafield on the product (nomadica.details) that the website reads with the product.
// Client-safe and pure.
import { NAMED_SWATCHES } from '@/utils/productGroup';

export const DETAILS_NAMESPACE = 'nomadica';
export const DETAILS_KEY = 'details';
/** The most the "Only … left" number can be. */
export const MAX_LIMITED = 999;

export interface ProductColour {
  name: string;
  /** "#1e1e1e" */
  hex: string;
  /** "Only 3 left" for this colour, typed by the admin. Null or absent = no message. */
  limited?: number | null;
}

export interface StoredDetails {
  colours: ProductColour[];
  /** Colour name by photo id (the number at the end); photos not listed are for every colour. */
  photos: Record<string, string>;
  /** Size chart id; "" = no chart; undefined = never chosen (T-shirts get the T-shirt chart). */
  sizeChart?: string;
  /** "Only 3 left" for a product without colours; with colours, each colour has its own. */
  limited: number | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- Storefront product nodes are untyped across the shop */

export const HEX = /^#[0-9a-f]{6}$/i;
const tail = (id: unknown) => String(id ?? '').split('/').pop()!.split('?')[0];
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const isColourOption = (name: unknown) => /^colou?rs?$/i.test(String(name ?? '').trim());
export const isSizeOption = (name: unknown) => /^sizes?$/i.test(String(name ?? '').trim());

const leftOf = (n: unknown): number | null => (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_LIMITED ? (n as number) : null);

/** Reads the saved JSON. Anything missing or damaged is simply left out. */
export function parseDetails(raw: unknown): StoredDetails {
  let v: any = raw;
  if (typeof v === 'string') {
    try { v = JSON.parse(v); } catch { v = null; }
  }
  if (!v || typeof v !== 'object') v = {};
  const colours = (Array.isArray(v.colours) ? v.colours : [])
    .filter((c: any) => typeof c?.name === 'string' && HEX.test(c?.hex))
    .map((c: any) => ({ name: c.name, hex: c.hex, ...(leftOf(c.limited) ? { limited: leftOf(c.limited) } : {}) }));
  const photos = Object.fromEntries(
    Object.entries(v.photos && typeof v.photos === 'object' ? v.photos : {}).filter((e): e is [string, string] => typeof e[1] === 'string'),
  );
  return { colours, photos, limited: leftOf(v.limited), ...(typeof v.sizeChart === 'string' ? { sizeChart: v.sizeChart } : {}) };
}

/** The saved details of a product as the website loads it. */
export const detailsOf = (node: any): StoredDetails => parseDetails(node?.detailsField?.value);

/** The typed "Only … left" number: the colour's own, or the product's when it has no colours. */
export const limitedFor = (details: StoredDetails, colour?: string | null): number | null =>
  colour ? details.colours.find((c) => same(c.name, colour))?.limited ?? null : details.limited;

/** The key a photo is saved under. */
export const photoKey = (mediaId: string) => tail(mediaId);

/** The shade to draw for a colour: the one the admin picked, else the usual one for that name. */
export function colourHex(name: string, colours: ProductColour[] = []): string {
  const picked = colours.find((c) => same(c.name, name))?.hex;
  if (picked) return picked;
  if (HEX.test(name.trim())) return name.trim();
  return Object.entries(NAMED_SWATCHES).find(([n]) => same(n, name))?.[1] ?? '#D4C5B0';
}

/** A variant's colour, from its Color/Colour option. */
export function colourOf(variant: any): string | null {
  const value = variant?.selectedOptions?.find((o: any) => isColourOption(o?.name))?.value?.trim();
  return value || null;
}

const nodesOf = (product: any): any[] => (product?.variants?.edges ?? []).map((e: any) => e?.node ?? e).filter(Boolean);

export interface OwnColour {
  name: string;
  hex: string;
  /** Storefront edges of this colour's sizes. */
  variants: any[];
  /** This colour's own photo, when it has one. */
  image?: string;
  available: boolean;
}

/** The colours sold inside this one product, in the store's order. */
export function ownColours(product: any): OwnColour[] {
  const details = detailsOf(product);
  const out: OwnColour[] = [];
  for (const node of nodesOf(product)) {
    const name = colourOf(node);
    if (!name) continue;
    let entry = out.find((c) => same(c.name, name));
    if (!entry) out.push((entry = { name, hex: colourHex(name, details.colours), variants: [], available: false }));
    entry.variants.push({ node });
    entry.image ??= node.image?.url;
    if ((node.available ?? node.availableForSale) !== false) entry.available = true;
  }
  return out;
}

/**
 * The photos to show for a colour: its own first, then the ones for every colour. A colour
 * without photos of its own shows the shared ones; if there are none either, all photos.
 */
export function photosForColour(product: any, colour: string | null): string[] {
  const all: string[] = (product?.images?.edges ?? []).map((e: any) => e?.node?.url).filter(Boolean);
  const { photos } = detailsOf(product);
  const media: { url: string; colour?: string }[] = (product?.media?.nodes ?? [])
    .filter((m: any) => m?.image?.url)
    .map((m: any) => ({ url: m.image.url as string, colour: photos[tail(m.id)] }));
  if (!colour || !media.some((m) => m.colour)) return all;
  const own = media.filter((m) => m.colour && same(m.colour, colour)).map((m) => m.url);
  const shared = media.filter((m) => !m.colour).map((m) => m.url);
  return own.length + shared.length > 0 ? [...own, ...shared] : all;
}

/** "Only 3 left" */
export const limitedText = (n: number) => `Only ${n} left`;

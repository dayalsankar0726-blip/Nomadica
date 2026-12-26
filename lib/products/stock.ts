// lib/products/stock.ts
//
// Whether a product shown on the website is sold out. Client-safe and pure.

/* eslint-disable @typescript-eslint/no-explicit-any -- Storefront product nodes are untyped across the shop */

/**
 * True when nothing of this product can be bought. Uses Shopify's own answer for the whole
 * product when present; otherwise every variant must be marked unavailable. Unknown = not sold out.
 */
export function isSoldOut(product: any): boolean {
  if (!product) return false;
  if (typeof product.availableForSale === 'boolean') return !product.availableForSale;
  const edges: any[] = Array.isArray(product.variants?.edges) ? product.variants.edges : [];
  const variants = edges.map((e) => e?.node ?? e).filter(Boolean);
  return variants.length > 0 && variants.every((v) => (v.available ?? v.availableForSale) === false);
}

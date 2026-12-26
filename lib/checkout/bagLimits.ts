// lib/checkout/bagLimits.ts
//
// What a bag can't hold: sizes that have sold out since they were added, and more of a colour
// than its typed "Only 3 left" number (all its sizes together). Client-safe and pure. The bag
// shows these; checkout refuses them.
import { colourOf, detailsOf, limitedFor, limitedText } from '@/lib/products/details';

/* eslint-disable @typescript-eslint/no-explicit-any -- Storefront product nodes are untyped across the shop */

export interface BagItem {
  id: string;
  quantity: number;
  /** The Storefront variant and product, with selectedOptions, availability and detailsField. */
  variant: any;
  product: any;
}

export interface LineLimit {
  /** The typed "Only … left" number. */
  left?: number;
  /** The most this line can hold next to the other sizes of the same colour. */
  max?: number;
  soldOut?: boolean;
}

export function bagLimits(items: BagItem[]): { limits: Record<string, LineLimit>; problems: string[] } {
  const limits: Record<string, LineLimit> = {};
  const problems = new Set<string>();
  const keyOf = (i: BagItem) => `${i.product?.id}|${(colourOf(i.variant) ?? '').toLowerCase()}`;
  const totals = new Map<string, number>();
  for (const i of items) totals.set(keyOf(i), (totals.get(keyOf(i)) ?? 0) + i.quantity);

  for (const i of items) {
    if (!i.product) continue;
    const name = i.product.title || 'A product';
    const colour = colourOf(i.variant);
    if ((i.variant?.available ?? i.variant?.availableForSale) === false) {
      const which = i.variant.title && i.variant.title !== 'Default Title' ? ` (${i.variant.title})` : '';
      limits[i.id] = { soldOut: true };
      problems.add(`${name}${which} is sold out. Please remove it from your bag.`);
      continue;
    }
    const left = limitedFor(detailsOf(i.product), colour);
    if (!left) continue;
    const total = totals.get(keyOf(i))!;
    limits[i.id] = { left, max: Math.max(left - (total - i.quantity), 0) };
    if (total > left) problems.add(`${name}${colour ? ` in ${colour}` : ''}: ${limitedText(left).toLowerCase()}. Please lower the quantity in your bag.`);
  }
  return { limits, problems: [...problems] };
}

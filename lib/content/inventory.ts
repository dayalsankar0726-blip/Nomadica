// lib/content/inventory.ts
//
// Shared types and rules for the dashboard's Inventory page. No server-only imports, so
// client components can use them.
import { z } from 'zod';
import type { ProductStatus } from './products';

/** One product on the Inventory page. */
export interface InventoryItem {
  id: string;
  title: string;
  handle: string;
  imageUrl: string | null;
  status: ProductStatus;
  published: boolean;
  /** False when Shopify doesn't count this product (e.g. made to order): it never runs out. */
  tracked: boolean;
  /** Units in stock, all sizes together. Can be below zero when more were sold than were in stock. */
  total: number;
  variantsCount: number;
  /** At least one size or colour has none left. */
  someOut: boolean;
  /** Shopify keeps selling it at zero ("Continue selling when out of stock"). */
  sellsWhenOut: boolean;
}

/** One size/colour of a product, with its stock at the store's main location. */
export interface StockRow {
  inventoryItemId: string;
  /** "M / Black", or "" for a product without sizes. */
  label: string;
  sku: string;
  tracked: boolean;
  sellsWhenOut: boolean;
  /** null when the main location doesn't stock it (another location or app does). */
  available: number | null;
}

/** This many units or fewer counts as running low. */
export const LOW_STOCK = 5;

export type StockState = 'out' | 'some' | 'low' | 'in' | 'always';

export function stockState(i: Pick<InventoryItem, 'tracked' | 'total' | 'someOut' | 'sellsWhenOut'>): StockState {
  if (!i.tracked) return 'always';
  if (i.total <= 0) return i.sellsWhenOut ? 'always' : 'out';
  if (i.someOut && !i.sellsWhenOut) return 'some';
  return i.total <= LOW_STOCK ? 'low' : 'in';
}

/** Why a row's number can't be changed, or null when it can. */
export function stockLocked(row: Pick<StockRow, 'tracked' | 'available'>): string | null {
  if (!row.tracked) return 'Not counted: always available';
  if (row.available === null) return 'Stocked at another location';
  return null;
}

/** Stock changes from the dashboard. `from` is the number the person saw, so a sale made meanwhile is never overwritten. */
export const STOCK_CHANGES = z
  .array(
    z.object({
      inventoryItemId: z.string().regex(/^gid:\/\/shopify\/InventoryItem\/\d+$/),
      from: z.number().int(),
      to: z
        .number({ message: 'Stock must be a whole number.' })
        .int('Stock must be a whole number.')
        .min(0, 'Stock can’t be below zero.')
        .max(1_000_000, 'That stock number is too high.'),
    }),
  )
  .min(1, 'Nothing has changed.')
  .max(250);
export type StockChange = z.infer<typeof STOCK_CHANGES>[number];

export const STALE_STOCK = 'The stock changed while you were editing (maybe a new order). Check the new numbers and save again.';

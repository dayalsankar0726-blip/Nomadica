// A product as the dashboard's product pickers show it (Shop pages and Home sections). Client-safe.
import { stockState, type InventoryItem } from './inventory';

export interface PickableProduct {
  id: string;
  title: string;
  imageUrl: string | null;
  /** "12 in stock", "Out of stock"... */
  stock: string;
  soldOut: boolean;
  /** False when it's a draft or switched off in Products: customers never see it. */
  live: boolean;
}

export function toPickable(i: InventoryItem): PickableProduct {
  const soldOut = stockState(i) === 'out';
  return {
    id: i.id,
    title: i.title,
    imageUrl: i.imageUrl,
    stock: soldOut ? 'Out of stock' : !i.tracked || i.total <= 0 ? 'Always available' : `${i.total} in stock`,
    soldOut,
    live: i.status === 'ACTIVE' && i.published,
  };
}

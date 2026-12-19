// The store's collections (handle + name) for the home page list and section editor, so
// staff see "Beach Vibes Collection" rather than a handle or a slot number.
import { useEffect, useState } from "react";
import { listCollectionOptions } from "../actions";
import { sortByCollectionOrder } from "@/lib/settings/site-settings";

export type CollectionOption = { handle: string; title: string };

type StorefrontList = { collections?: { edges?: { node?: { handle?: unknown; title?: unknown } }[] } };

/** Collections from the Shopify admin connection, else the public store list. */
export function useCollectionOptions(): CollectionOption[] {
  const [collections, setCollections] = useState<CollectionOption[]>([]);
  useEffect(() => {
    let live = true;
    (async () => {
      const fromAdmin = await listCollectionOptions().catch(() => null);
      if (fromAdmin) {
        if (live) setCollections(fromAdmin);
        return;
      }
      const j = (await fetch("/api/collections").then((r) => (r.ok ? r.json() : null)).catch(() => null)) as StorefrontList | null;
      const list = (j?.collections?.edges ?? [])
        .map((e) => e.node)
        .filter((n): n is { handle: string; title: unknown } => typeof n?.handle === "string")
        .map((n) => ({ handle: n.handle, title: typeof n.title === "string" && n.title ? n.title : n.handle }));
      if (live) setCollections(list);
    })();
    return () => {
      live = false;
    };
  }, []);
  return collections;
}

/** The collection a slot row shows today: the nth collection in the saved order. */
export function collectionInSlot(collections: CollectionOption[], order: string[], slot: number): CollectionOption | undefined {
  return sortByCollectionOrder(collections, order)[slot];
}

/** "Collection: Beach Vibes Collection" or "Collection no. 2 (currently Beach Vibes Collection)". */
export function describeCollectionRow(
  d: { collectionHandle?: string; collectionSlot?: number },
  collections: CollectionOption[],
  order: string[],
): string {
  if (d.collectionHandle) {
    const name = collections.find((c) => c.handle === d.collectionHandle)?.title ?? d.collectionHandle;
    return `Collection: ${name}`;
  }
  const slot = d.collectionSlot ?? 0;
  const current = collectionInSlot(collections, order, slot);
  return `Collection no. ${slot + 1}${current ? ` (currently ${current.title})` : ""}`;
}

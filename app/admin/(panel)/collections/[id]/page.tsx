import { requireAdmin } from "@/lib/content/auth";
import { redirect } from "next/navigation";
import { Alert } from "@mui/material";
import { collectionsBackend } from "@/lib/content/collections-backend";
import type { AdminCollection } from "@/lib/content/collections";
import { CollectionEditor } from "../../../_components/CollectionEditor";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";

// The URL carries Shopify's number for the collection: /admin/collections/123456789.
export default async function EditCollectionPage({ params }: { params: Promise<{ id: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { id } = await params;
  if (!/^\d{1,20}$/.test(id)) redirect("/admin/collections?missing=1");
  const backend = await collectionsBackend();
  if (!backend) return <ShopifyNotConnected />;
  let collection: AdminCollection | null;
  try {
    collection = await backend.get(`gid://shopify/Collection/${id}`);
  } catch (err) {
    console.error("Could not load the collection from Shopify:", err);
    return <Alert severity="error">Couldn&apos;t load this collection from Shopify. Reload the page to try again.</Alert>;
  }
  if (!collection) redirect("/admin/collections?missing=1");
  return <CollectionEditor key={collection.id} collection={collection} />;
}

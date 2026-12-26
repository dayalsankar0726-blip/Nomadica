import { requireAdmin } from "@/lib/content/auth";
import { collectionsBackend } from "@/lib/content/collections-backend";
import { CollectionEditor } from "../../../_components/CollectionEditor";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";

export default async function NewCollectionPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const backend = await collectionsBackend();
  if (!backend) return <ShopifyNotConnected />;
  return <CollectionEditor collection={null} />;
}

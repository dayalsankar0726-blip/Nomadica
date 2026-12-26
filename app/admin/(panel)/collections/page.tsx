import { requireAdmin } from "@/lib/content/auth";
import { Alert } from "@mui/material";
import { collectionsBackend } from "@/lib/content/collections-backend";
import { withoutShopLists } from "@/lib/content/shop-lists";
import type { AdminCollectionSummary } from "@/lib/content/collections";
import { CollectionList } from "../../_components/CollectionList";
import { PageHeader } from "../../_components/PageHeader";
import { ShopifyNotConnected } from "../../_components/ShopifyNotConnected";

export default async function CollectionsPage({ searchParams }: { searchParams: Promise<{ missing?: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { missing } = await searchParams;
  const backend = await collectionsBackend();
  let items: AdminCollectionSummary[] | null = null;
  if (backend) {
    try {
      // Shop All, New Arrivals and Best Sellers have their own pages under Shop.
      items = withoutShopLists(await backend.list());
    } catch (err) {
      console.error("Could not load collections from Shopify:", err);
    }
  }
  return (
    <>
      <PageHeader
        title="Collections"
        subtitle="Your Shopify collections. Changes made here are saved straight into Shopify and show on the website."
      />
      {missing && <Alert severity="warning" sx={{ mb: 2 }}>That collection no longer exists in Shopify. Here is the current list.</Alert>}
      {!backend ? (
        <ShopifyNotConnected />
      ) : items === null ? (
        <Alert severity="error">Couldn&apos;t load the collections from Shopify. Reload the page to try again.</Alert>
      ) : (
        <CollectionList items={items} />
      )}
    </>
  );
}

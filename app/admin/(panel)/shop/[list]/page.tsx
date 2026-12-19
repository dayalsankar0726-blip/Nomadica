import { notFound } from "next/navigation";
import { Alert } from "@mui/material";
import { requireAdmin } from "@/lib/content/auth";
import { collectionsBackend } from "@/lib/content/collections-backend";
import { SHOP_LISTS, type ShopListSlug } from "@/lib/content/shop-lists";
import { PageHeader } from "../../../_components/PageHeader";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";
import { ShopListView } from "../../../_components/ShopListView";

// Shop → New Arrivals / Best Sellers: what the website page shows now, and how to choose its products.
export default async function ShopListPage({ params }: { params: Promise<{ list: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { list: slug } = await params;
  const list = SHOP_LISTS[slug as ShopListSlug];
  if (!list) notFound();
  const backend = await collectionsBackend();
  if (!backend) return <ShopifyNotConnected />;

  let found: { id: string; title: string; productsCount: number; published: boolean } | null = null;
  try {
    const all = await backend.list();
    // The website takes the first handle that exists, so show that one.
    for (const handle of list.handles) {
      const c = all.find((x) => x.handle === handle);
      if (c) { found = { id: c.id, title: c.title, productsCount: c.productsCount, published: c.published }; break; }
    }
  } catch (err) {
    console.error("Could not load collections from Shopify:", err);
    return (
      <>
        <PageHeader title={list.title} />
        <Alert severity="error">Couldn&apos;t load this list from Shopify. Reload the page to try again.</Alert>
      </>
    );
  }

  return (
    <>
      <PageHeader title={list.title} subtitle={`The Shop → ${list.title} page of your website.`} />
      <ShopListView slug={slug as ShopListSlug} title={list.title} path={list.path} automatic={list.automatic} collection={found} />
    </>
  );
}

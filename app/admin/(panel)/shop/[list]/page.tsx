import { notFound } from "next/navigation";
import { Alert } from "@mui/material";
import { requireAdmin } from "@/lib/content/auth";
import { collectionsBackend } from "@/lib/content/collections-backend";
import { productsBackend } from "@/lib/content/products-backend";
import { toPickable } from "@/lib/content/pickable";
import { SHOP_LISTS, type ShopListSlug } from "@/lib/content/shop-lists";
import { getSiteSettingsForAdmin } from "@/lib/settings/server";
import { PageHeader } from "../../../_components/PageHeader";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";
import { ShopSelection } from "../../../_components/ShopSelection";

// Shop → Shop All / New Arrivals / Best Sellers: tick the products the website page shows.
export default async function ShopListPage({ params }: { params: Promise<{ list: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { list: slug } = await params;
  if (!Object.hasOwn(SHOP_LISTS, slug)) notFound();
  const list = SHOP_LISTS[slug as ShopListSlug];
  const header = <PageHeader title={list.title} subtitle={`Select the products customers see on your website’s ${list.title} page.`} />;
  const [collections, products] = await Promise.all([collectionsBackend(), productsBackend()]);
  if (!collections || !products) return <>{header}<ShopifyNotConnected /></>;

  let view: Omit<React.ComponentProps<typeof ShopSelection>, "slug" | "title" | "path" | "isShopAll"> | null = null;
  try {
    const [all, stock, settings] = await Promise.all([collections.list(), products.inventory(), getSiteSettingsForAdmin()]);
    const found = list.handles.map((h) => all.find((c) => c.handle === h)).find(Boolean);
    const saved = found ? await collections.get(found.id) : null;
    const items = stock.items.map(toPickable);
    // Shop All shows everything until its first save, so everything on sale starts ticked.
    const isShopAll = list.kind === "all";
    const chosen = isShopAll ? settings.productPages.shopAll && !!saved : !!saved?.published;
    const everything = isShopAll && !chosen;
    view = {
      products: items,
      more: stock.more,
      chosen,
      selected: everything ? items.filter((p) => p.live).map((p) => p.id) : (saved?.products ?? []).map((p) => p.id),
    };
  } catch (err) {
    console.error("Could not load the product selection from Shopify:", err);
  }
  return (
    <>
      {header}
      {view ? (
        <ShopSelection key={slug} slug={slug as ShopListSlug} title={list.title} path={list.path} isShopAll={list.kind === "all"} {...view} />
      ) : (
        <Alert severity="error">Couldn&apos;t load the products from Shopify. Reload the page to try again.</Alert>
      )}
    </>
  );
}

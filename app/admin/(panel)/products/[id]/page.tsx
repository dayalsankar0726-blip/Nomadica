import { requireAdmin } from "@/lib/content/auth";
import { redirect } from "next/navigation";
import { Alert } from "@mui/material";
import { getSizeChartsForAdmin } from "@/lib/content/size-charts";
import { productsBackend } from "@/lib/content/products-backend";
import type { AdminProductDetail } from "@/lib/content/products";
import { SHOP_LISTS, type ShopListSlug } from "@/lib/content/shop-lists";
import { ProductEditor } from "../../../_components/ProductEditor";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";

// The URL carries Shopify's number for the product: /admin/products/123456789.
export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ added?: string; from?: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { id } = await params;
  if (!/^\d{1,20}$/.test(id)) redirect("/admin/products?missing=1");
  const backend = await productsBackend();
  if (!backend) return <ShopifyNotConnected />;
  let product: AdminProductDetail | null;
  try {
    product = await backend.get(`gid://shopify/Product/${id}`);
  } catch (err) {
    console.error("Could not load the product from Shopify:", err);
    return <Alert severity="error">Couldn&apos;t load this product from Shopify. Reload the page to try again.</Alert>;
  }
  if (!product) redirect("/admin/products?missing=1");
  const { added, from } = await searchParams;
  return <ProductEditor key={product.id} product={product} charts={await getSizeChartsForAdmin()} from={from && Object.hasOwn(SHOP_LISTS, from) ? (from as ShopListSlug) : undefined} added={added === "ok" || added === "check" ? added : undefined} />;
}

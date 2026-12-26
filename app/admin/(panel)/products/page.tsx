import { requireAdmin } from "@/lib/content/auth";
import { Alert } from "@mui/material";
import { productsBackend } from "@/lib/content/products-backend";
import { productPlacements } from "@/lib/content/placements";
import type { AdminProductSummary } from "@/lib/content/products";
import { ProductList } from "../../_components/ProductList";
import { PageHeader } from "../../_components/PageHeader";
import { ShopifyNotConnected } from "../../_components/ShopifyNotConnected";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ missing?: string; q?: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { missing, q } = await searchParams;
  const term = (q ?? "").slice(0, 80);
  const backend = await productsBackend();
  let items: AdminProductSummary[] | null = null;
  let placements: Record<string, string[]> | null = null;
  if (backend) {
    try {
      items = await backend.list(term);
      placements = await productPlacements(backend, items.map((p) => p.id));
    } catch (err) {
      console.error("Could not load products from Shopify:", err);
    }
  }
  return (
    <>
      <PageHeader title="Products" subtitle="Add products and their details here. Then choose where they show: Home, Shop All, New Arrivals, Best Sellers or a collection." />
      {missing && <Alert severity="warning" sx={{ mb: 2 }}>That product no longer exists in Shopify. Here is the current list.</Alert>}
      {!backend ? (
        <ShopifyNotConnected />
      ) : items === null ? (
        <Alert severity="error">Couldn&apos;t load the products from Shopify. Reload the page to try again.</Alert>
      ) : (
        <ProductList items={items} term={term} placements={placements} />
      )}
    </>
  );
}

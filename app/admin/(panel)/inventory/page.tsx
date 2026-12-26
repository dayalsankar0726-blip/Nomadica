import { Alert } from "@mui/material";
import { requireAdmin } from "@/lib/content/auth";
import { productsBackend } from "@/lib/content/products-backend";
import { getSiteSettingsForAdmin } from "@/lib/settings/server";
import { InventoryView } from "../../_components/InventoryView";
import { PageHeader } from "../../_components/PageHeader";
import { ShopifyNotConnected } from "../../_components/ShopifyNotConnected";

export default async function InventoryPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const backend = await productsBackend();
  const [list, settings] = await Promise.all([
    backend?.inventory().catch((err: unknown) => {
      console.error("Could not load the inventory from Shopify:", err);
      return null;
    }),
    getSiteSettingsForAdmin(),
  ]);
  return (
    <>
      <PageHeader title="Inventory" subtitle="How many of each product you have, and what the website does when one runs out. Saved straight into Shopify." />
      {!backend ? (
        <ShopifyNotConnected />
      ) : !list ? (
        <Alert severity="error">Couldn&apos;t load the stock from Shopify. Reload the page to try again. If it keeps failing, check the Shopify app has the read_products and read_inventory access (see Settings).</Alert>
      ) : (
        <InventoryView items={list.items} more={list.more} soldOut={settings.stock.soldOut} />
      )}
    </>
  );
}

import { requireAdmin } from "@/lib/content/auth";
import { redirect } from "next/navigation";
import { Alert } from "@mui/material";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";
import { OrderView } from "../../../_components/StoreViews";
import type { OrderDetail } from "@/lib/content/store";
import { shopHandle, storeBackend, storeError } from "@/lib/content/store-backend";

// The URL carries Shopify's number for the order: /admin/orders/123456789.
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { id } = await params;
  if (!/^\d{1,20}$/.test(id)) redirect("/admin/orders?missing=1");
  const backend = await storeBackend();
  if (!backend) return <ShopifyNotConnected />;
  let order: OrderDetail | null;
  try {
    order = await backend.getOrder(`gid://shopify/Order/${id}`);
  } catch (err) {
    console.error("Could not load an order from Shopify:", err instanceof Error ? err.message : err);
    return <Alert severity="error">{storeError(err, "orders")}</Alert>;
  }
  if (!order) redirect("/admin/orders?missing=1");
  return <OrderView order={order} shop={backend.mode === "shopify" ? shopHandle() : null} />;
}

import { requireAdmin } from "@/lib/content/auth";
import { redirect } from "next/navigation";
import { Alert } from "@mui/material";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";
import { CustomerView } from "../../../_components/StoreViews";
import type { CustomerDetail } from "@/lib/content/store";
import { shopHandle, storeBackend, storeError } from "@/lib/content/store-backend";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { id } = await params;
  if (!/^\d{1,20}$/.test(id)) redirect("/admin/customers?missing=1");
  const backend = await storeBackend();
  if (!backend) return <ShopifyNotConnected />;
  let customer: CustomerDetail | null;
  try {
    customer = await backend.getCustomer(`gid://shopify/Customer/${id}`);
  } catch (err) {
    console.error("Could not load a customer from Shopify:", err instanceof Error ? err.message : err);
    return <Alert severity="error">{storeError(err, "customers")}</Alert>;
  }
  if (!customer) redirect("/admin/customers?missing=1");
  return <CustomerView customer={customer} shop={backend.mode === "shopify" ? shopHandle() : null} />;
}

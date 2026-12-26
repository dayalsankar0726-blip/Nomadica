import { requireAdmin } from "@/lib/content/auth";
import { getSizeChartsForAdmin } from "@/lib/content/size-charts";
import { productsBackend } from "@/lib/content/products-backend";
import { ProductEditor } from "../../../_components/ProductEditor";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";

export default async function NewProductPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const backend = await productsBackend();
  if (!backend) return <ShopifyNotConnected />;
  return <ProductEditor product={null} charts={await getSizeChartsForAdmin()} />;
}

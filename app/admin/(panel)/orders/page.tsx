import { requireAdmin } from "@/lib/content/auth";
import { PageHeader } from "../../_components/PageHeader";
import { ShopifyNotConnected } from "../../_components/ShopifyNotConnected";
import { OrdersView } from "../../_components/StoreViews";
import { cleanCursor, cleanSearch, isOrderFilter, type OrderSummary, type Page } from "@/lib/content/store";
import { storeBackend, storeError } from "@/lib/content/store-backend";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; after?: string; missing?: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const sp = await searchParams;
  const term = cleanSearch(sp.q ?? "");
  const filter = isOrderFilter(sp.status) ? sp.status : "all";
  const after = cleanCursor(sp.after);
  const backend = await storeBackend();
  let page: Page<OrderSummary> | null = null;
  let error: string | undefined;
  if (backend) {
    try {
      page = await backend.listOrders(term, filter, after);
    } catch (err) {
      console.error("Could not load orders from Shopify:", err instanceof Error ? err.message : err);
      error = storeError(err, "orders");
    }
  }
  return (
    <>
      <PageHeader title="Orders" subtitle={sp.missing ? "That order couldn't be found. Here is the latest list." : "Every order from the website, newest first."} />
      {backend ? <OrdersView page={page} term={term} filter={filter} after={after} error={error} /> : <ShopifyNotConnected />}
    </>
  );
}

import { requireAdmin } from "@/lib/content/auth";
import { PageHeader } from "../../_components/PageHeader";
import { ShopifyNotConnected } from "../../_components/ShopifyNotConnected";
import { CustomersView } from "../../_components/StoreViews";
import { cleanCursor, cleanSearch, type CustomerSummary, type Page } from "@/lib/content/store";
import { storeBackend, storeError } from "@/lib/content/store-backend";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; after?: string; missing?: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const sp = await searchParams;
  const term = cleanSearch(sp.q ?? "");
  const after = cleanCursor(sp.after);
  const backend = await storeBackend();
  let page: Page<CustomerSummary> | null = null;
  let error: string | undefined;
  if (backend) {
    try {
      page = await backend.listCustomers(term, after);
    } catch (err) {
      console.error("Could not load customers from Shopify:", err instanceof Error ? err.message : err);
      error = storeError(err, "customers");
    }
  }
  return (
    <>
      <PageHeader title="Customers" subtitle={sp.missing ? "That customer couldn't be found. Here is the latest list." : "People who have shopped with Nomadica, most recent first."} />
      {backend ? <CustomersView page={page} term={term} after={after} error={error} /> : <ShopifyNotConnected />}
    </>
  );
}

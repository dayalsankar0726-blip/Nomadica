import { requireAdmin } from "@/lib/content/auth";
import { Stack } from "@mui/material";
import { loadContentSummary, loadSales } from "@/lib/content/overview";
import { ContentOnlyDashboard, NewProductButton, SalesDashboard } from "../_components/Overview";
import { PageHeader } from "../_components/PageHeader";

// The admin's first page: how the store is selling, plus quick links to the website content.
export default async function DashboardPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const [sales, content] = await Promise.all([loadSales(), loadContentSummary()]);
  return (
    <>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { sm: "flex-start" }, mb: { xs: 3, sm: 0 } }}>
        <PageHeader title="Sales dashboard" subtitle="How the store is doing over the last 30 days, from your Shopify orders." />
        <NewProductButton />
      </Stack>
      {sales.state === "ok" ? (
        <SalesDashboard sales={sales.data} content={content} />
      ) : (
        <ContentOnlyDashboard
          content={content}
          message={
            sales.state === "not-connected"
              ? "Once the store's Shopify Admin API token is added (with access to orders), this page shows revenue, orders, best sellers and recent orders."
              : "Couldn't load the orders from Shopify just now. Reload the page to try again."
          }
        />
      )}
    </>
  );
}

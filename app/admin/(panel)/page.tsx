import { requireAdmin } from "@/lib/content/auth";
import { Stack } from "@mui/material";
import { loadContentSummary, loadOutOfStock, loadSales } from "@/lib/content/overview";
import { websiteStatus } from "@/lib/content/website-status";
import { getSiteSettingsForAdmin } from "@/lib/settings/server";
import { ContentOnlyDashboard, NewProductButton, SalesDashboard } from "../_components/Overview";
import { PageHeader } from "../_components/PageHeader";

// The admin's first page: how the store is selling, and what the website shows right now.
export default async function DashboardPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const [sales, content, outOfStock, settings] = await Promise.all([loadSales(), loadContentSummary(), loadOutOfStock(), getSiteSettingsForAdmin()]);
  const status = websiteStatus({ settings, content, outOfStock });
  return (
    <>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { sm: "flex-start" }, mb: 3 }}>
        <PageHeader title="Dashboard" subtitle="Your sales over the last 30 days, and what your website shows right now." />
        <NewProductButton />
      </Stack>
      {sales.state === "ok" ? (
        <SalesDashboard sales={sales.data} status={status} />
      ) : (
        <ContentOnlyDashboard
          status={status}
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

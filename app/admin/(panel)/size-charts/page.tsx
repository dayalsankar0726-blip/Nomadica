import { requireAdmin } from "@/lib/content/auth";
import { getSizeChartsForAdmin } from "@/lib/content/size-charts";
import { PageHeader } from "../../_components/PageHeader";
import { SizeChartList } from "../../_components/SizeChartList";

export default async function SizeChartsPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  return (
    <>
      <PageHeader title="Size charts" subtitle="Make a chart once, then choose it for each product. Customers open it from “Size guide” on the product page." />
      <SizeChartList charts={await getSizeChartsForAdmin()} />
    </>
  );
}

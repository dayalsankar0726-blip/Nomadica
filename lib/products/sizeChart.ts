// lib/products/sizeChart.ts
//
// Size charts: made once in the dashboard (Size charts), then chosen for each product.
// The built-in one was transcribed from /public/Size_Chart.jpg (Nomadica unisex round-neck
// T-shirts, measurements in inches). Client-safe.

export interface SizeChart {
  id: string;
  title: string;
  unit: "inches" | "cm";
  sizes: string[];
  /** One value per size, in the order of `sizes`. */
  rows: Array<{ label: string; values: string[] }>;
  note: string;
  /** Optional picture of the chart. */
  image: string;
}

export const TEE_CHART_ID = "tee";

const inches = (from: number, step: number) => Array.from({ length: 8 }, (_, i) => String(from + i * step));

export const TEE_SIZE_CHART: SizeChart = {
  id: TEE_CHART_ID,
  title: "Unisex round neck T-shirts",
  unit: "inches",
  sizes: ["S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"],
  rows: [
    { label: "Chest", values: inches(38, 2) },
    { label: "Length", values: inches(26, 1) },
  ],
  note: "Sizes may rarely vary in the range of +/- 0.5 inches. Chest is measured around the chest; length from the top of the shoulder to the hem.",
  image: "/Size_Chart.jpg",
};

/** The charts a store starts with. */
export const DEFAULT_SIZE_CHARTS: SizeChart[] = [TEE_SIZE_CHART];

/** The chart a product gets when nobody chose one: T-shirts the T-shirt chart, others none. */
export function automaticChartId(product: { productType?: string; category?: string; name?: string; rawName?: string }): string {
  const text = [product.productType, product.category, product.name, product.rawName].filter(Boolean).join(" ").toLowerCase();
  return /\b(tee|tees|t-shirt|t-shirts|tshirt|tshirts)\b/.test(text) ? TEE_CHART_ID : "";
}

/** The size chart to show for a product, or null when it has none. */
export function sizeChartFor(
  product: { productType?: string; category?: string; name?: string; rawName?: string },
  chosen?: string,
  charts: SizeChart[] = DEFAULT_SIZE_CHARTS,
): SizeChart | null {
  const id = chosen ?? automaticChartId(product);
  return charts.find((c) => c.id === id) ?? null;
}

/** Sizes of a product that the chart has no measurements for ("M - 40" matches "M"). */
export function sizesMissingFrom(chart: SizeChart, sizes: string[]): string[] {
  const head = (s: string) => s.trim().toLowerCase().split(/\s+-\s+/)[0].replace(/^2xl$/, "xxl").replace(/^xxxl$/, "3xl");
  const known = new Set(chart.sizes.map(head));
  return sizes.filter((s) => !known.has(head(s)));
}

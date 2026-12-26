// lib/content/size-charts.ts
//
// Reads and saves the size charts. With the Shopify Admin keys they are a shop metafield
// (nomadica.size_charts); in local development and demo mode they stay in memory. Server only.
import { z } from 'zod';
import { cache } from 'react';
import { getAdminClient } from '@/lib/shopify/admin';
import { changeShopJson, readShopJson } from '@/lib/shopify/shop-json';
import { settingsInMemory } from '@/lib/settings/server';
import { DEFAULT_SIZE_CHARTS, type SizeChart } from '@/lib/products/sizeChart';
import { isImageUrl } from './links';
import { isDemo } from './demo';

export const SIZE_CHARTS_TAG = 'shopify:size-charts';
const KEY = 'size_charts';
export const MAX_CHARTS = 50;

const text = (max: number) => z.string().trim().max(max);

export const SIZE_CHART_SCHEMA = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,40}$/),
    title: text(80).min(1, 'Give the size chart a name.'),
    unit: z.enum(['inches', 'cm']),
    sizes: z.array(text(30).min(1, 'Every size needs a name, like M.')).min(1, 'Add at least one size.').max(20),
    rows: z
      .array(z.object({ label: text(40).min(1, 'Every measurement needs a name, like Chest.'), values: z.array(text(20)) }))
      .min(1, 'Add at least one measurement, like Chest.')
      .max(10),
    note: text(500),
    image: z.string().trim().max(1000).refine((v) => v === '' || isImageUrl(v), 'Upload the picture again.'),
  })
  .superRefine((c, ctx) => {
    const twice = (list: string[]) => new Set(list.map((x) => x.toLowerCase())).size !== list.length;
    if (twice(c.sizes)) ctx.addIssue({ code: 'custom', message: 'The same size is in the chart twice.' });
    if (twice(c.rows.map((r) => r.label))) ctx.addIssue({ code: 'custom', message: 'The same measurement is in the chart twice.' });
    if (c.rows.some((r) => r.values.length !== c.sizes.length || r.values.some((v) => !v))) {
      ctx.addIssue({ code: 'custom', message: 'Fill in every box of the chart.' });
    }
  });

/** Saved charts that are still valid; a damaged one never hides the others. Null = nothing saved yet. */
function parse(raw: unknown): SizeChart[] {
  if (!Array.isArray(raw)) return DEFAULT_SIZE_CHARTS;
  return raw.flatMap((c) => {
    const r = SIZE_CHART_SCHEMA.safeParse(c);
    return r.success ? [r.data] : [];
  });
}

const g = globalThis as unknown as { __nomadicaSizeCharts?: SizeChart[] };

/** For the website. If Shopify can't be reached, the built-in chart. */
export const getSizeCharts = cache(async (): Promise<SizeChart[]> => {
  if (settingsInMemory()) return g.__nomadicaSizeCharts ?? DEFAULT_SIZE_CHARTS;
  const client = getAdminClient();
  if (!client) return DEFAULT_SIZE_CHARTS;
  try {
    return parse(await readShopJson(client, KEY, SIZE_CHARTS_TAG));
  } catch (err) {
    console.error('Failed to load the size charts; using the built-in one:', err);
    return DEFAULT_SIZE_CHARTS;
  }
});

/** For the dashboard: in demo mode always the in-memory copy. */
export async function getSizeChartsForAdmin(): Promise<SizeChart[]> {
  return (await isDemo()) ? g.__nomadicaSizeCharts ?? DEFAULT_SIZE_CHARTS : getSizeCharts();
}

export async function changeSizeCharts(change: (charts: SizeChart[]) => SizeChart[]): Promise<void> {
  if (settingsInMemory() || (await isDemo())) {
    g.__nomadicaSizeCharts = structuredClone(change(g.__nomadicaSizeCharts ?? DEFAULT_SIZE_CHARTS));
    return;
  }
  const client = getAdminClient();
  if (!client) throw new Error('Shopify is not connected');
  await changeShopJson(client, KEY, (raw) => change(parse(raw)));
}

/** Back to the built-in chart (tests). */
export function resetSizeCharts(): void {
  delete g.__nomadicaSizeCharts;
}

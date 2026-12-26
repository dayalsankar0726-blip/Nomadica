'use server';
// Saving and deleting the reusable size charts.
import { updateTag } from 'next/cache';
import { adminForAction } from '@/lib/content/auth';
import { MAX_CHARTS, SIZE_CHARTS_TAG, SIZE_CHART_SCHEMA, changeSizeCharts } from '@/lib/content/size-charts';

type Result = { ok: true } | { ok: false; error: string };

/** Adds a chart, or replaces the one with the same id. */
export async function saveSizeChart(input: unknown): Promise<Result> {
  const admin = await adminForAction();
  if ('error' in admin) return { ok: false, error: admin.error };
  const parsed = SIZE_CHART_SCHEMA.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the chart and try again.' };
  const chart = parsed.data;
  return change((charts) => {
    if (charts.some((c) => c.id !== chart.id && c.title.toLowerCase() === chart.title.toLowerCase())) return 'Another size chart already has this name.';
    if (charts.some((c) => c.id === chart.id)) return charts.map((c) => (c.id === chart.id ? chart : c));
    return charts.length >= MAX_CHARTS ? `Up to ${MAX_CHARTS} size charts.` : [...charts, chart];
  });
}

export async function deleteSizeChart(id: string): Promise<Result> {
  // Deleting is for owners, the same as products and sections.
  const owner = await adminForAction('owner');
  if ('error' in owner) return { ok: false, error: owner.error };
  return change((charts) => charts.filter((c) => c.id !== id));
}

/** Runs a change that may answer with a problem instead of a new list. */
async function change(fn: (charts: Parameters<Parameters<typeof changeSizeCharts>[0]>[0]) => ReturnType<Parameters<typeof changeSizeCharts>[0]> | string): Promise<Result> {
  let problem: string | null = null;
  try {
    await changeSizeCharts((charts) => {
      const r = fn(charts);
      if (typeof r !== 'string') return r;
      problem = r;
      return charts;
    });
  } catch (err) {
    console.error('Could not save the size charts:', err);
    return { ok: false, error: 'Couldn’t save to Shopify. Check the connection and try again.' };
  }
  if (problem) return { ok: false, error: problem };
  updateTag(SIZE_CHARTS_TAG);
  return { ok: true };
}

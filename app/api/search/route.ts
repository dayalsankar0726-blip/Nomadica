// app/api/search/route.ts
import { ShopifyStorefrontClient } from '@/lib/shopify/client';
import { STOREFRONT_QUERIES } from '@/lib/shopify/queries';
import { getEnvironment } from '@/utils/env';
import { sampleProductNodes } from '@/lib/content/demo-catalog';
import { NextResponse, NextRequest } from 'next/server';
import { catalogSamplesAllowed } from '@/lib/devMocks';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') || '';
  const first = parseInt(searchParams.get('first') || '10');

  try {
    const env = getEnvironment();
    const storefrontToken = process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN;

    if (env.shopUrl && storefrontToken) {
      const client = new ShopifyStorefrontClient(env.shopUrl, storefrontToken);
      const data = await client.request(STOREFRONT_QUERIES.SEARCH_PRODUCTS, { query, first });
      return NextResponse.json(data);
    }
  } catch (error) {
    console.error(`Failed to fetch live search for ${query}, falling back to mock:`, error);
  }

  // Sample data is for local development only; production shows an error instead of fake items.
  if (!catalogSamplesAllowed()) {
    return NextResponse.json({ error: 'Store data is temporarily unavailable' }, { status: 503 });
  }

  // Fallback to mock search
  // The same sample shop as every other page (the demo dashboard's, in development).
  const all = sampleProductNodes();
  const q = query.toLowerCase();
  const filtered = q.length > 0
    ? all.filter(p =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      )
    : all;

  const edges = filtered.slice(0, first).map(node => ({ node }));

  return NextResponse.json({
    search: {
      edges
    }
  });
}

// app/api/collections/route.ts
import { ShopifyStorefrontClient } from '@/lib/shopify/client';
import { STOREFRONT_QUERIES } from '@/lib/shopify/queries';
import { getEnvironment } from '@/utils/env';
import { sampleCollectionNodes } from '@/lib/content/demo-catalog';
import { shopListOf } from '@/lib/content/shop-lists';
import { NextResponse } from 'next/server';
import { catalogSamplesAllowed } from '@/lib/devMocks';

export async function GET() {
  try {
    const env = getEnvironment();
    const storefrontToken = process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN;

    if (env.shopUrl && storefrontToken) {
      const client = new ShopifyStorefrontClient(env.shopUrl, storefrontToken);
      const data = await client.request(STOREFRONT_QUERIES.GET_COLLECTIONS, { first: 50 });
      // Shop All, New Arrivals and Best Sellers have their own pages, so they aren't cards here.
      const all = (data?.collections?.edges ?? []) as { node: { handle: string } }[];
      return NextResponse.json({ ...data, collections: { ...data?.collections, edges: all.filter((e) => !shopListOf(e.node.handle)) } });
    }
  } catch (error) {
    console.error('Failed to fetch live collections, falling back to mock:', error);
  }

  // Sample data is for local development only; production shows an error instead of fake items.
  if (!catalogSamplesAllowed()) {
    return NextResponse.json({ error: 'Store data is temporarily unavailable' }, { status: 503 });
  }

  // Sample collections (in local development: the demo dashboard's published ones)
  const edges = sampleCollectionNodes().filter((c) => !shopListOf(c.handle)).map(({ id, title, handle, description, image }) => ({
    node: { id, title, handle, description, image },
  }));

  return NextResponse.json({
    collections: {
      edges
    }
  });
}

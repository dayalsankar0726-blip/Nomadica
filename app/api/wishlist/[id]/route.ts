// app/api/wishlist/[id]/route.ts
import { ShopifyStorefrontClient } from '@/lib/shopify/client';
import { getEnvironment } from '@/utils/env';
import { sampleFlatProducts } from '@/lib/content/demo-catalog';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

/** The product fields the wishlist query reads (Storefront `nodes` lookup). */
type WishlistProductNode = {
  id: string;
  title: string;
  handle: string;
  productType?: string;
  category?: string;
  images?: { edges?: Array<{ node?: { url?: string } }> };
  variants?: { edges?: Array<{ node?: { price?: { amount?: string } } }> };
};

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const cookieStore = await cookies();
    const authHeader = request.headers.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;
    const headerToken = request.headers.get('x-customer-token') || bearerToken;
    const cookieToken = cookieStore.get('customer_access_token')?.value;
    const customerAccessToken = headerToken || cookieToken;
    const authCookie = cookieStore.get('nomadica_auth')?.value;

    const isAuthed = !!customerAccessToken || authCookie === 'true';

    if (!isAuthed) {
      return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
    }

    const wishlistCookie = cookieStore.get('shopify_wishlist')?.value;
    let productIds: string[] = [];

    if (wishlistCookie) {
      try {
        productIds = JSON.parse(wishlistCookie);
      } catch {}
    }

    const index = productIds.indexOf(id);
    if (index !== -1) {
      productIds.splice(index, 1);
    }

    // Save back to cookie
    cookieStore.set('shopify_wishlist', JSON.stringify(productIds), {
      path: '/',
      maxAge: 60 * 60 * 24 * 30
    });

    const env = getEnvironment();
    const storefrontToken = process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN;

    if (env.shopUrl && storefrontToken && productIds.length > 0) {
      try {
        const client = new ShopifyStorefrontClient(env.shopUrl, storefrontToken);
        const query = `
          query GetProductsByIds($ids: [ID!]!) {
            nodes(ids: $ids) {
              ... on Product {
                id
                title
                description
                handle
                productType
                images(first: 1) {
                  edges {
                    node {
                      url
                      altText
                    }
                  }
                }
                variants(first: 1) {
                  edges {
                    node {
                      id
                      title
                      price {
                        amount
                        currencyCode
                      }
                      available: availableForSale
                    }
                  }
                }
              }
            }
          }
        `;
        const data = await client.request<{ nodes: Array<WishlistProductNode | null> }>(query, { ids: productIds });
        const wishlistProducts = (data.nodes || [])
          .filter((node): node is WishlistProductNode => node !== null && node !== undefined)
          .map((node: WishlistProductNode) => ({
            id: node.id,
            name: node.title,
            price: parseFloat(node.variants?.edges?.[0]?.node?.price?.amount || '0'),
            image: node.images?.edges?.[0]?.node?.url || '',
            category: node.productType || node.category || 'Tops',
            handle: node.handle
          }));
        return NextResponse.json({
          wishlist: wishlistProducts,
          success: true
        });
      } catch (err) {
        console.error('Failed to fetch live products for wishlist after deletion, falling back to mock:', err);
      }
    }

    const wishlistProducts = sampleFlatProducts().filter(p => productIds.includes(p.id));

    return NextResponse.json({
      wishlist: wishlistProducts,
      success: true
    });
  } catch (error) {
    console.error('Remove from wishlist failed:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

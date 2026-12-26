// app/api/wishlist/route.ts
import { isColourOption } from '@/lib/products/details';
import { ShopifyStorefrontClient } from '@/lib/shopify/client';
import { getEnvironment } from '@/utils/env';
import { sampleFlatProducts } from '@/lib/content/demo-catalog';
import { cookies } from 'next/headers';
import { NextResponse, NextRequest } from 'next/server';
import { catalogSamplesAllowed } from '@/lib/devMocks';
import { productVisibility } from '@/lib/shopify/visibility';
import { sampleProductById } from '@/lib/content/demo-catalog';

type Money = { amount?: string; currencyCode?: string };

/** Product fields the wishlist query reads. */
type WishlistProductFields = {
  id: string;
  title: string;
  handle: string;
  productType?: string;
  category?: string;
  images?: { edges?: Array<{ node?: { url?: string } }> };
  variants?: { edges?: Array<{ node?: { price?: Money; compareAtPrice?: Money } }> };
};

/** A Storefront `nodes` result: a ProductVariant (has `product`) or a whole Product. */
type WishlistNode = WishlistProductFields & {
  product?: WishlistProductFields;
  selectedOptions?: Array<{ name: string; value: string }>;
  price?: Money;
  compareAtPrice?: Money;
  image?: { url?: string } | null;
};

export async function GET(request: Request) {
  const cookieStore = await cookies();
  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;
  const headerToken = request.headers.get('x-customer-token') || bearerToken;
  const cookieToken = cookieStore.get('customer_access_token')?.value;
  const customerAccessToken = headerToken || cookieToken;
  const authCookie = cookieStore.get('nomadica_auth')?.value;

  const isAuthed = !!customerAccessToken || authCookie === 'true';

  // Unauthenticated users have no stored wishlist items
  if (!isAuthed) {
    return NextResponse.json({ wishlist: [] });
  }

  const wishlistCookie = cookieStore.get('shopify_wishlist')?.value;
  let productIds: string[] = [];

  if (wishlistCookie) {
    try {
      productIds = JSON.parse(wishlistCookie);
    } catch {}
  }

  if (productIds.length === 0) {
    return NextResponse.json({ wishlist: [] });
  }

  const env = getEnvironment();
  const storefrontToken = process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN;

  if (env.shopUrl && storefrontToken && productIds.length > 0) {
    try {
      const client = new ShopifyStorefrontClient(env.shopUrl, storefrontToken);
      const query = `
        query GetNodesByIds($ids: [ID!]!) {
          nodes(ids: $ids) {
            ... on Product {
              id
              title
              description
              handle
              productType
              collections(first: 1) { edges { node { handle } } }
              images(first: 2) {
                edges {
                  node {
                    url
                    altText
                  }
                }
              }
              variants(first: 50) {
                edges {
                  node {
                    id
                    title
                    price {
                      amount
                      currencyCode
                    }
                    compareAtPrice {
                      amount
                      currencyCode
                    }
                    selectedOptions {
                      name
                      value
                    }
                    available: availableForSale
                  }
                }
              }
            }
            ... on ProductVariant {
              id
              title
              price {
                amount
                currencyCode
              }
              compareAtPrice {
                amount
                currencyCode
              }
              selectedOptions {
                name
                value
              }
              image {
                url
              }
              product {
                id
                title
                handle
                productType
                collections(first: 1) { edges { node { handle } } }
                images(first: 2) {
                  edges {
                    node {
                      url
                    }
                  }
                }
                variants(first: 50) {
                  edges {
                    node {
                      id
                      title
                      price {
                        amount
                        currencyCode
                      }
                      compareAtPrice {
                        amount
                        currencyCode
                      }
                      selectedOptions {
                        name
                        value
                      }
                      available: availableForSale
                      image { url }
                    }
                  }
                }
              }
            }
          }
        }
      `;
      const data = await client.request<{ nodes: Array<WishlistNode | null> }>(query, { ids: productIds });
      const { shown } = await productVisibility();
      const wishlistProducts = (data.nodes || [])
        .filter((node): node is WishlistNode => node !== null && node !== undefined && shown(node.product ?? node))
        .map((node: WishlistNode) => {
          const isVariant = !!node.product;
          
          if (isVariant) {
            // Mapping for ProductVariant node
            const parent = node.product as WishlistProductFields;
            const colorOption = node.selectedOptions?.find((o) => isColourOption(o.name))?.value;
            
            return {
              id: node.id,
              productId: parent.id,
              name: colorOption ? `${colorOption} ${parent.title}` : parent.title,
              price: parseFloat(node.price?.amount || '0'),
              originalPrice: parseFloat(node.compareAtPrice?.amount || '0') || undefined,
              image: node.image?.url || parent.images?.edges?.[0]?.node?.url || '',
              mockupImage: node.image?.url || parent.images?.edges?.[1]?.node?.url || parent.images?.edges?.[0]?.node?.url || '',
              category: parent.productType || 'Tops',
              handle: parent.handle,
              allVariants: parent.variants?.edges || []
            };
          } else {
            // Mapping for Product node (fallback if they added whole product)
            return {
              id: node.id,
              productId: node.id,
              name: node.title,
              price: parseFloat(node.variants?.edges?.[0]?.node?.price?.amount || '0'),
              originalPrice: parseFloat(node.variants?.edges?.[0]?.node?.compareAtPrice?.amount || '0') || undefined,
              image: node.images?.edges?.[0]?.node?.url || '',
              mockupImage: node.images?.edges?.[1]?.node?.url || node.images?.edges?.[0]?.node?.url || '',
              category: node.productType || node.category || 'Tops',
              handle: node.handle,
              allVariants: node.variants?.edges || [],
            };
          }
        });
      return NextResponse.json({
        wishlist: wishlistProducts
      });
    } catch (err) {
      console.error('Failed to fetch live products for wishlist, falling back to mock:', err);
    }
  }

  // Find products matching the wishlisted IDs
  // Sample data is for local development only; production shows an error instead of fake items.
  if (!catalogSamplesAllowed()) {
    return NextResponse.json({ error: 'Store data is temporarily unavailable' }, { status: 503 });
  }

  const { shown } = await productVisibility();
  const wishlistProducts = sampleFlatProducts().filter(p => productIds.includes(p.id) && shown(sampleProductById(p.id)));

  return NextResponse.json({
    wishlist: wishlistProducts
  });
}

export async function POST(request: NextRequest) {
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
      return NextResponse.json({ error: 'Please sign in to add items to your wishlist' }, { status: 401 });
    }

    const { productId } = await request.json();
    if (!productId) {
      return NextResponse.json({ error: 'Missing productId' }, { status: 400 });
    }

    const wishlistCookie = cookieStore.get('shopify_wishlist')?.value;
    let productIds: string[] = [];

    if (wishlistCookie) {
      try {
        productIds = JSON.parse(wishlistCookie);
      } catch {}
    }

    if (!productIds.includes(productId)) {
      productIds.push(productId);
    }

    // Save back to cookie (expires in 30 days)
    cookieStore.set('shopify_wishlist', JSON.stringify(productIds), {
      path: '/',
      maxAge: 60 * 60 * 24 * 30
    });

    const { shown } = await productVisibility();
    const wishlistProducts = sampleFlatProducts().filter(p => productIds.includes(p.id) && shown(sampleProductById(p.id)));

    return NextResponse.json({
      wishlist: wishlistProducts,
      success: true
    });
  } catch (error) {
    console.error('Add to wishlist failed:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

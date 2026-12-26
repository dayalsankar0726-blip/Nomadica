// app/api/cart/route.ts
import { ShopifyStorefrontClient } from '@/lib/shopify/client';
import { STOREFRONT_QUERIES } from '@/lib/shopify/queries';
import { getEnvironment } from '@/utils/env';
import { cookies } from 'next/headers';
import { NextResponse, NextRequest } from 'next/server';
import { catalogSamplesAllowed } from '@/lib/devMocks';

/** A line item as sent by the storefront when creating a cart. */
interface CartLineInput {
  merchandiseId?: string;
  variantId?: string;
  quantity: number;
  price?: number;
  productTitle?: string;
  title?: string;
  image?: string;
}

export async function POST(request: NextRequest) {
  try {
    const { lineItems } = await request.json();
    const env = getEnvironment();
    const storefrontToken = process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN;


    if (env.shopUrl && storefrontToken) {
      try {
        const client = new ShopifyStorefrontClient(env.shopUrl, storefrontToken);
        const input = {
          input: {
            lines: lineItems.map((item: CartLineInput) => ({
              merchandiseId: item.merchandiseId || item.variantId,
              quantity: item.quantity,
            })),
          },
        };
        
        const data = await client.request(STOREFRONT_QUERIES.CREATE_CART, input);
        
        if (data?.cartCreate?.userErrors && data.cartCreate.userErrors.length > 0) {
          console.error('[CART API] Shopify returned userErrors:', JSON.stringify(data.cartCreate.userErrors, null, 2));
          console.error('[CART API] This usually means invalid variant IDs. Check that variant IDs exist in the Shopify store.');
        }

        if (data?.cartCreate?.cart) {
          console.log('[CART API] ✅ Successfully created live Shopify cart:', data.cartCreate.cart.id);
          return NextResponse.json(data);
        } else {
          console.warn('[CART API] ⚠️ Shopify cartCreate returned null. Falling back to mock cart...');
        }
      } catch (err: unknown) {
        console.error('[CART API] Failed to create cart on Shopify:', (err as { message?: string } | null | undefined)?.message || err);
        console.error('[CART API] Full error:', err);
      }
    } else {
      console.warn('[CART API] Shopify config not available, using mock cart');
    }

    // Sample data is for local development only; production shows an error instead of fake items.
    if (!catalogSamplesAllowed()) {
      return NextResponse.json({ error: 'Store data is temporarily unavailable' }, { status: 503 });
    }

    // Mock cart creation fallback
    const cartId = `MOCK_CART_${Date.now()}`;
    const cookieStore = await cookies();
    
    console.log('[CART API] 📦 Creating mock cart:', cartId);
    
    cookieStore.set(`shopify_cart_${cartId}`, JSON.stringify(lineItems.map((item: CartLineInput) => ({
      merchandiseId: item.merchandiseId || item.variantId,
      variantId: item.variantId || item.merchandiseId,
      quantity: item.quantity,
      price: item.price || 3499,
      productTitle: item.productTitle || item.title || 'Product',
      title: item.title || 'Default Size',
      image: item.image || ''
    }))), {
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return NextResponse.json({
      cartCreate: {
        cart: {
          id: cartId,
          checkoutUrl: `/checkout?cartId=${cartId}`,
          lines: {
            edges: lineItems.map((item: CartLineInput, idx: number) => ({
              node: {
                id: `line_${idx}`,
                quantity: item.quantity,
                merchandise: {
                  id: item.merchandiseId || item.variantId,
                  title: item.title || 'Default Size',
                  price: { amount: String(item.price || 3499), currencyCode: 'INR' },
                  product: {
                    id: '1',
                    title: item.productTitle || item.title || 'Product',
                    images: {
                      edges: item.image ? [{ node: { url: item.image } }] : []
                    }
                  }
                }
              }
            }))
          }
        },
        userErrors: []
      }
    });

  } catch (error) {
    console.error('Cart creation error:', error);
    return NextResponse.json({ error: 'Failed to create cart' }, { status: 500 });
  }
}

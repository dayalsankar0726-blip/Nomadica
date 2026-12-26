// lib/devMocks.ts
//
// Sample data used in local development (NODE_ENV !== 'production') when the store is
// not configured. In production, only the catalog and bag may use samples, and only in
// the demo preview (see demoPreviewEnabled). Orders, accounts and checkout never do.
import { MOCK_ORDERS } from '@/utils/mockData';
import { SITE } from '@/lib/site';

export const isDevelopment = process.env.NODE_ENV !== 'production';

export function isStorefrontConfigured(): boolean {
  const token = process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  return !!process.env.SHOPIFY_APP_URL && !!token && token.trim() !== '';
}

/** Dev sample mode: development build with no Shopify Storefront credentials. */
export function devSamplesEnabled(): boolean {
  return isDevelopment && !isStorefrontConfigured();
}

/**
 * Demo preview: a production deploy (e.g. Vercel) with no Shopify credentials yet, and
 * SITE.demoPreview switched on. Shoppers can browse sample products and use the bag, but
 * checkout and accounts stay off and a banner says it's a preview. It switches itself off
 * as soon as the Shopify keys are added, so real products always win.
 */
export function demoPreviewEnabled(): boolean {
  return !isDevelopment && SITE.demoPreview && !isStorefrontConfigured();
}

/** Sample products, collections and bag: local development, or the demo preview. */
export function catalogSamplesAllowed(): boolean {
  return isDevelopment || demoPreviewEnabled();
}

export function mockOrderEdges() {
  return MOCK_ORDERS.map((order) => ({
    node: {
      id: order.id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      email: order.email,
      totalPrice: { amount: String(order.total), currencyCode: 'INR' },
      status: order.status,
      canCancel: false,
      isPrepaid: true,
      lineItems: {
        edges: order.lineItems.map((item) => ({
          node: {
            id: item.id,
            title: item.title,
            quantity: item.quantity,
            variant: { price: { amount: String(item.price), currencyCode: 'INR' } },
          },
        })),
      },
    },
  }));
}

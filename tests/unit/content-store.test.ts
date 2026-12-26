import { describe, expect, it } from 'vitest';
import { cleanCursor, cleanSearch, FILTER_STATUSES, isOrderFilter, paymentKind } from '@/lib/content/store';
import { demoStore } from '@/lib/content/demo-store';

describe('store helpers', () => {
  it('tells cash on delivery from online payments', () => {
    expect(paymentKind(['nomadica-web', 'cod'], [])).toBe('COD');
    expect(paymentKind([], ['Cash on Delivery (COD)'])).toBe('COD');
    expect(paymentKind([], ['razorpay'])).toBe('Online');
    expect(paymentKind([], [])).toBe('Other');
  });
  it('keeps search text and page cursors safe', () => {
    expect(cleanSearch('  #1042 <script>  ')).toBe('#1042 script');
    expect(cleanCursor('eyJsYXN0X2lkIjo0fQ==')).toBe('eyJsYXN0X2lkIjo0fQ==');
    expect(cleanCursor('a b"c')).toBeNull();
    expect(isOrderFilter('shipped')).toBe(true);
    expect(isOrderFilter('toString')).toBe(false);
  });
});

describe('demo store', () => {
  it('filters orders by status and pages through them', async () => {
    const first = await demoStore.listOrders('', 'all', null);
    expect(first.items).toHaveLength(50);
    expect(first.next).toBe('50');
    const cancelled = await demoStore.listOrders('', 'cancelled', null);
    expect(cancelled.items.every((o) => FILTER_STATUSES.cancelled!.includes(o.status))).toBe(true);
  });
  it('links orders and customers both ways', async () => {
    const { items } = await demoStore.listOrders('', 'all', null);
    const order = await demoStore.getOrder(items[0].id);
    expect(order?.customer?.id).toBeTruthy();
    const customer = await demoStore.getCustomer(order!.customer!.id!);
    expect(customer?.recentOrders.some((o) => o.id === order!.id)).toBe(true);
    expect(customer?.email).toMatch(/@example\.com$/);
  });
});

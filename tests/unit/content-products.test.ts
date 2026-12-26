import { describe, expect, it } from 'vitest';
import { MAX_IMAGES, PRODUCT_INPUT, buildVariantRows, isPrintOnDemand, parseTags } from '@/lib/content/products';

const variant = (options: string[], price = '799') => ({ options, price, compareAtPrice: '', sku: '', stock: 0 });
const base = {
  title: 'Trek Mode On Tee',
  description: '',
  descriptionChanged: false,
  status: 'ACTIVE' as const,
  vendor: 'Nomadica',
  productType: 'T-Shirt',
  tags: [],
  images: [{ url: 'https://cdn.shopify.com/s/files/tee.jpg', alt: '' }],
  options: [{ name: 'Size', values: ['S', 'M'] }],
  variants: [variant(['S']), variant(['M'])],
  collectionIds: [],
  published: true,
};

describe('product input', () => {
  it('accepts a normal product', () => {
    expect(PRODUCT_INPUT.safeParse(base).success).toBe(true);
  });
  it('rejects bad prices and a compare-at price that is not higher', () => {
    expect(PRODUCT_INPUT.safeParse({ ...base, variants: [variant(['S'], 'abc'), variant(['M'])] }).success).toBe(false);
    expect(PRODUCT_INPUT.safeParse({ ...base, variants: [{ ...variant(['S']), compareAtPrice: '500' }, variant(['M'])] }).success).toBe(false);
    expect(PRODUCT_INPUT.safeParse({ ...base, variants: [{ ...variant(['S']), compareAtPrice: '999' }, variant(['M'])] }).success).toBe(true);
  });
  it('rejects duplicate options, values and variants', () => {
    expect(PRODUCT_INPUT.safeParse({ ...base, options: [{ name: 'Size', values: ['S', 's'] }] }).success).toBe(false);
    expect(PRODUCT_INPUT.safeParse({ ...base, variants: [variant(['S']), variant(['S'])] }).success).toBe(false);
  });
  it('rejects variants that do not match the options', () => {
    expect(PRODUCT_INPUT.safeParse({ ...base, variants: [variant(['S', 'Black'])] }).success).toBe(false);
  });
  it('needs at least one image and allows up to the limit', () => {
    expect(PRODUCT_INPUT.safeParse({ ...base, images: [] }).success).toBe(false);
    const many = (n: number) => Array.from({ length: n }, (_, i) => ({ url: `https://cdn.shopify.com/s/files/${i}.jpg`, alt: '' }));
    expect(PRODUCT_INPUT.safeParse({ ...base, images: many(MAX_IMAGES) }).success).toBe(true);
    expect(PRODUCT_INPUT.safeParse({ ...base, images: many(MAX_IMAGES + 1) }).success).toBe(false);
  });
  it('accepts a product with no options and one variant', () => {
    expect(PRODUCT_INPUT.safeParse({ ...base, options: [], variants: [variant([])] }).success).toBe(true);
  });
});

describe('variant rows', () => {
  it('makes every combination and keeps existing rows', () => {
    const existing = [{ ...variant(['M', 'Black'], '899'), id: 'gid://shopify/ProductVariant/1', sku: 'KEEP' }];
    const rows = buildVariantRows(
      [{ name: 'Size', values: ['S', 'M'] }, { name: 'Colour', values: ['Black', 'White'] }],
      existing,
      { price: '' },
    );
    expect(rows.map((r) => r.options.join('/'))).toEqual(['S/Black', 'S/White', 'M/Black', 'M/White']);
    expect(rows[2].sku).toBe('KEEP');
    expect(rows[0].price).toBe('899'); // New rows start from the first existing price.
  });
  it('gives one row when there are no options', () => {
    expect(buildVariantRows([], [], { price: '799' })).toHaveLength(1);
  });
});

describe('helpers', () => {
  it('spots print-on-demand products', () => {
    expect(isPrintOnDemand({ vendor: 'Unitee Studios', tags: [] })).toBe(true);
    expect(isPrintOnDemand({ vendor: 'Nomadica', tags: ['unitee'] })).toBe(true);
    expect(isPrintOnDemand({ vendor: 'Nomadica', tags: ['beach'] })).toBe(false);
  });
  it('parses tags', () => {
    expect(parseTags(' beach, summer ,, beach ')).toEqual(['beach', 'summer']);
  });
});

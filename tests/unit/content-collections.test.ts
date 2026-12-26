import { describe, expect, it } from 'vitest';
import { COLLECTION_INPUT, htmlToText, isCollectionGid, textToHtml } from '@/lib/content/collections';
import { parseSectionData } from '@/lib/content/sections';
import { pickCollections } from '@/components/home/CollectionsSection';

const base = {
  title: 'Beach Vibes',
  description: '',
  descriptionChanged: false,
  imageUrl: '',
  imageAlt: '',
  published: true,
  kind: 'manual' as const,
  productIds: [],
  tagRules: [],
  matchAll: true,
};

describe('collection input', () => {
  it('accepts a manual collection and Shopify product ids', () => {
    expect(COLLECTION_INPUT.safeParse({ ...base, productIds: ['gid://shopify/Product/123'] }).success).toBe(true);
  });
  it('rejects a missing title, bad product ids and unsafe images', () => {
    expect(COLLECTION_INPUT.safeParse({ ...base, title: '  ' }).success).toBe(false);
    expect(COLLECTION_INPUT.safeParse({ ...base, productIds: ['123'] }).success).toBe(false);
    expect(COLLECTION_INPUT.safeParse({ ...base, imageUrl: 'javascript:alert(1)' }).success).toBe(false);
  });
  it('needs at least one tag rule for an automatic collection', () => {
    expect(COLLECTION_INPUT.safeParse({ ...base, kind: 'smart' }).success).toBe(false);
    expect(COLLECTION_INPUT.safeParse({ ...base, kind: 'smart', tagRules: [{ tag: 'beach' }] }).success).toBe(true);
  });
  it('recognises collection ids', () => {
    expect(isCollectionGid('gid://shopify/Collection/42')).toBe(true);
    expect(isCollectionGid('gid://shopify/Product/42')).toBe(false);
  });
});

describe('description text', () => {
  it('turns paragraphs into escaped HTML and back', () => {
    const html = textToHtml('Sun & sand <3\n\nSecond line');
    expect(html).toBe('<p>Sun &amp; sand &lt;3</p><p>Second line</p>');
    expect(htmlToText(html)).toBe('Sun & sand <3\n\nSecond line');
  });
});

describe('home collections section', () => {
  const cols = [{ handle: 'beach-vibes' }, { handle: 'travel-quotes' }, { handle: 'destination-collection' }];
  it('shows every collection in the usual order when none are chosen', () => {
    expect(pickCollections(cols).map((c) => c.handle)).toEqual(['destination-collection', 'travel-quotes', 'beach-vibes']);
  });
  it('shows only the chosen collections, in the chosen order, skipping missing ones', () => {
    expect(pickCollections(cols, ['beach-vibes', 'gone', 'travel-quotes']).map((c) => c.handle)).toEqual(['beach-vibes', 'travel-quotes']);
  });
  it('still accepts sections saved before it had settings', () => {
    expect(parseSectionData('collections_grid', {}).ok).toBe(true);
    expect(parseSectionData('collections_grid', { title: 'Shop by trip', handles: ['beach-vibes'], backgroundImage: '' }).ok).toBe(true);
  });
});

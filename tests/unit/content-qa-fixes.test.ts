import { describe, expect, it } from 'vitest';
import { jsonLdHtml } from '@/components/seo/JsonLd';
import { isImageUrl, isSafeHref, isSitePath, youTubeId } from '@/lib/content/links';
import { textToArticleHtml } from '@/lib/content/articles';
import { priceProblem } from '@/lib/content/products';

describe('search-engine data (JSON-LD)', () => {
  it('cannot be closed early by a title', () => {
    const html = jsonLdHtml({ name: '</script><script>alert(1)</script>' });
    expect(html).not.toContain('<');
    expect(html).not.toContain('>');
    expect(JSON.parse(html)).toEqual({ name: '</script><script>alert(1)</script>' });
  });
});

describe('links staff type in', () => {
  it('accepts paths inside the site and https links', () => {
    for (const ok of ['/shop', '/collections/beach?sort=new#top', '/Main Banner 1.jpg', 'https://nomadica.in/x']) {
      expect(isSafeHref(ok)).toBe(true);
    }
  });
  it('refuses links a browser would send to another website', () => {
    for (const bad of ['//evil.com', '/\\evil.com', '/\t/evil.com', '/\n/evil.com', 'javascript:alert(1)', 'http://evil.com', 'https://evil.com\\@x']) {
      expect(isSafeHref(bad)).toBe(false);
    }
    expect(isSitePath('//evil.com')).toBe(false);
    expect(isImageUrl('/\\evil.com/a.jpg')).toBe(false);
  });
  it('article links to another website are not treated as site links', () => {
    expect(textToArticleHtml('[x](//evil.com)')).not.toContain('href');
    expect(textToArticleHtml('[x](/\\evil.com)')).not.toContain('href');
    expect(textToArticleHtml('[x](/journal)')).toContain('href="/journal"');
  });
  it('checks youtu.be ids', () => {
    expect(youTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youTubeId('https://youtu.be/../../x')).toBeNull();
  });
});

describe('product prices', () => {
  it('explains each problem', () => {
    expect(priceProblem('799')).toBeNull();
    expect(priceProblem('799.50')).toBeNull();
    expect(priceProblem('')).toMatch(/Add a price/);
    expect(priceProblem('-50')).toMatch(/below zero/);
    expect(priceProblem('1,299')).toMatch(/without commas/);
    expect(priceProblem('99999999999')).toMatch(/too high/);
  });
});

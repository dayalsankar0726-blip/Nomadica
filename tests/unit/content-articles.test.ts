import { describe, expect, it } from 'vitest';
import {
  ARTICLE_INPUT,
  articleHtmlToText,
  isArticleGid,
  readingMinutes,
  summaryToHtml,
  summaryToText,
  textToArticleHtml,
} from '@/lib/content/articles';

const base = {
  title: 'A Weekend in the Ghats',
  body: 'Hello',
  bodyChanged: true,
  summary: '',
  summaryChanged: true,
  author: 'Nomadica',
  tags: ['Guides'],
  imageUrl: '/beach-bg.jpg',
  imageAlt: '',
  published: false,
};

describe('article text formatting', () => {
  it('turns the simple writing rules into HTML', () => {
    const html = textToArticleHtml('Intro line\nsecond line\n\n## Heading\n\n- one\n- two\n\n1. first\n2. second\n\n> A quote\n\nSee **this** [map](https://example.com/x) and [shop](/shop)');
    expect(html).toContain('<p>Intro line<br>second line</p>');
    expect(html).toContain('<h2>Heading</h2>');
    expect(html).toContain('<ul><li>one</li><li>two</li></ul>');
    expect(html).toContain('<ol><li>first</li><li>second</li></ol>');
    expect(html).toContain('<blockquote><p>A quote</p></blockquote>');
    expect(html).toContain('<strong>this</strong>');
    expect(html).toContain('<a href="https://example.com/x" target="_blank" rel="noopener noreferrer">map</a>');
    expect(html).toContain('<a href="/shop">shop</a>');
  });

  it('escapes HTML typed into the editor and ignores unsafe links', () => {
    const html = textToArticleHtml('<script>alert(1)</script> [x](javascript:alert(1))');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('href="javascript');
  });

  it('round-trips through the editor text', () => {
    const text = 'Intro\n\n## Heading\n\n- one\n- two\n\n1. first\n2. second\n\n> Quote\n\nSome **bold** and [link](https://example.com)';
    expect(articleHtmlToText(textToArticleHtml(text))).toBe(text);
  });

  it('reads Shopify HTML with classes and entities', () => {
    expect(articleHtmlToText('<p class="lead">Tea &amp; <em>moss</em></p><h2 class="x">Walk</h2>')).toBe('Tea & moss\n\n## Walk');
  });

  it('handles the summary and reading time', () => {
    expect(summaryToHtml('a < b')).toBe('<p>a &lt; b</p>');
    expect(summaryToHtml('  ')).toBe('');
    expect(summaryToText('<p>a &lt; b</p>')).toBe('a < b');
    expect(readingMinutes('word '.repeat(450))).toBe(3);
  });
});

describe('article input', () => {
  it('needs a title, text and cover image', () => {
    expect(ARTICLE_INPUT.safeParse(base).success).toBe(true);
    expect(ARTICLE_INPUT.safeParse({ ...base, title: ' ' }).success).toBe(false);
    expect(ARTICLE_INPUT.safeParse({ ...base, body: '' }).success).toBe(false);
    const noImage = ARTICLE_INPUT.safeParse({ ...base, imageUrl: '' });
    expect(noImage.success).toBe(false);
    expect(noImage.error?.issues[0].message).toMatch(/cover image/);
    expect(ARTICLE_INPUT.safeParse({ ...base, imageUrl: 'http://insecure.example/x.jpg' }).success).toBe(false);
  });

  it('only accepts Shopify article ids', () => {
    expect(isArticleGid('gid://shopify/Article/123')).toBe(true);
    expect(isArticleGid('gid://shopify/Product/123')).toBe(false);
  });
});

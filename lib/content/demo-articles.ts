// lib/content/demo-articles.ts
//
// A pretend Journal blog for local demo mode: the website's sample articles
// (MOCK_ARTICLES in lib/shopify/journal.ts) kept in this dev server's memory. The local
// website's Journal reads them through lib/content/demo-catalog.ts, so edits show there.
// Same behaviour as the real backend, but nothing reaches Shopify.
import { MOCK_ARTICLES } from '@/lib/shopify/journal';
import type { ArticlesBackend } from './articles-backend';
import { summaryToHtml, textToArticleHtml, type AdminArticle } from './articles';

const gid = (n: number) => `gid://shopify/Article/${n}`;

function seed(): AdminArticle[] {
  const samples: AdminArticle[] = MOCK_ARTICLES.map((a, i) => ({
    id: gid(7001 + i),
    handle: a.handle,
    title: a.title,
    author: a.authorV2.name,
    tags: a.tags,
    imageUrl: a.image.url || null,
    imageAlt: a.image.altText ?? '',
    published: true,
    publishedAt: a.publishedAt,
    createdAt: a.publishedAt,
    updatedAt: a.publishedAt,
    body: a.contentHtml,
    summary: summaryToHtml(a.excerpt),
  }));
  samples.push({
    id: gid(7100),
    handle: 'packing-light-for-the-monsoon',
    title: 'Packing Light for the Monsoon',
    author: 'Nomadica',
    tags: ['Guides', 'India'],
    imageUrl: '/features.jpg',
    imageAlt: 'Rain over green hills',
    published: false,
    publishedAt: null,
    createdAt: '2026-12-10T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
    body: textToArticleHtml('A draft about travelling in the rains.\n\n## What to pack\n\n- A light rain jacket\n- Quick-dry tees\n- Sandals with grip'),
    summary: summaryToHtml('What to carry when the clouds roll in.'),
  });
  return samples;
}

const g = globalThis as unknown as { __nomadicaDemoArticlesV2?: AdminArticle[] };
const store = () => (g.__nomadicaDemoArticlesV2 ??= seed());

/** Every demo article (drafts too), for the local website to filter. */
export const demoArticleStore = (): readonly AdminArticle[] => store();

/** Back to the sample articles (tests). */
export function resetDemoArticles(): void {
  g.__nomadicaDemoArticlesV2 = seed();
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'article';

export const demoArticles: ArticlesBackend = {
  mode: 'demo',
  async list() {
    return store()
      .map(({ body: _b, summary: _s, imageAlt: _a, ...rest }) => structuredClone(rest)) // eslint-disable-line @typescript-eslint/no-unused-vars
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async get(id) {
    const a = store().find((x) => x.id === id);
    return a ? structuredClone(a) : null;
  },
  async create(input) {
    const list = store();
    const n = 8000 + list.length + Math.floor(Math.random() * 1000);
    let handle = slug(input.title);
    if (list.some((a) => a.handle === handle)) handle = `${handle}-${n}`;
    const now = new Date().toISOString();
    list.push({
      id: gid(n),
      handle,
      title: input.title,
      author: input.author || 'Nomadica',
      tags: input.tags,
      imageUrl: input.imageUrl,
      imageAlt: input.imageAlt,
      published: input.published,
      publishedAt: input.published ? now : null,
      createdAt: now,
      updatedAt: now,
      body: textToArticleHtml(input.body),
      summary: summaryToHtml(input.summary),
    });
    return { id: gid(n) };
  },
  async update(before, input) {
    const a = store().find((x) => x.id === before.id);
    if (!a) return { error: 'This article no longer exists.' };
    const now = new Date().toISOString();
    a.title = input.title;
    a.author = input.author || 'Nomadica';
    a.tags = input.tags;
    if (input.bodyChanged) a.body = textToArticleHtml(input.body);
    if (input.summaryChanged) a.summary = summaryToHtml(input.summary);
    a.imageUrl = input.imageUrl;
    a.imageAlt = input.imageAlt;
    if (input.published && !a.published) a.publishedAt = now;
    a.published = input.published;
    a.updatedAt = now;
    return { ok: true };
  },
  async setPublished(id, published) {
    const a = store().find((x) => x.id === id);
    if (!a) return { error: 'This article no longer exists.' };
    if (published && !a.published) a.publishedAt = new Date().toISOString();
    a.published = published;
    a.updatedAt = new Date().toISOString();
    return { ok: true };
  },
  async remove(id) {
    g.__nomadicaDemoArticlesV2 = store().filter((a) => a.id !== id);
    return { ok: true };
  },
};

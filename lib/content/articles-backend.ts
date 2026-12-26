// lib/content/articles-backend.ts
//
// Where the admin's Articles pages read and write: the real Shopify blog (Admin API), or in
// local demo mode a pretend blog kept in memory, so testing never changes Shopify.
import { getAdminClient } from '@/lib/shopify/admin';
import { ShopifyArticlesAdmin } from '@/lib/shopify/articles-admin';
import type { AdminArticle, AdminArticleSummary, ArticleInput } from './articles';
import { isDemo } from './demo';

export interface ArticlesBackend {
  /** "shopify" writes to the real store; "demo" only to this computer's memory. */
  mode: 'shopify' | 'demo';
  list(): Promise<AdminArticleSummary[]>;
  get(id: string): Promise<AdminArticle | null>;
  create(input: ArticleInput): Promise<{ id: string } | { error: string }>;
  update(before: AdminArticle, input: ArticleInput): Promise<{ ok: true } | { error: string }>;
  setPublished(id: string, published: boolean): Promise<{ ok: true } | { error: string }>;
  remove(id: string): Promise<{ ok: true } | { error: string }>;
}

/** The backend for this request, or null when the Shopify admin token isn't set up. */
export async function articlesBackend(): Promise<ArticlesBackend | null> {
  if (await isDemo()) {
    const { demoArticles } = await import('./demo-articles');
    return demoArticles;
  }
  const client = getAdminClient();
  if (!client) return null;
  const shopify = new ShopifyArticlesAdmin(client);
  return {
    mode: 'shopify',
    list: () => shopify.list(),
    get: (id) => shopify.get(id),
    create: (input) => shopify.create(input),
    update: (before, input) => shopify.update(before, input),
    setPublished: (id, published) => shopify.setPublished(id, published),
    remove: (id) => shopify.remove(id),
  };
}

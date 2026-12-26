// lib/shopify/articles-admin.ts
//
// Reads and writes Journal articles (Shopify blog posts) for the content admin, through the
// Admin API (see lib/shopify/admin.ts, server only). Needs the scopes read_content and
// write_content (or read/write_online_store_pages).
//
// Articles go into the blog with the handle "news", which the website's /journal page reads.
// If the store has no such blog yet, the first article creates it.
//
// Checked against the 2026-10 docs: articleCreate(article:), articleUpdate(id:, article:),
// articleDelete(id:), blogs(query:"handle:news"), blogCreate(blog:). Not yet run against a real
// store: the ArticleUpdateInput fields author / isPublished and the UPDATED_AT sort key.
import type { ShopifyAdminClient } from './client';
import {
  JOURNAL_BLOG_HANDLE,
  summaryToHtml,
  textToArticleHtml,
  type AdminArticle,
  type AdminArticleSummary,
  type ArticleInput,
} from '@/lib/content/articles';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type UserError = { field?: string[] | null; message: string };

const DEFAULT_AUTHOR = 'Nomadica';
const SUMMARY_FIELDS = `id handle title tags isPublished publishedAt createdAt updatedAt author { name } image { url altText }`;

const firstError = (errors: UserError[] | undefined): string | null => (errors?.length ? errors.map((e) => e.message).join(' ') : null);
const numericId = (gid: string) => gid.split('/').pop() ?? '';

function toSummary(a: Json): AdminArticleSummary {
  return {
    id: a.id,
    handle: a.handle,
    title: a.title,
    author: a.author?.name ?? '',
    tags: a.tags ?? [],
    imageUrl: a.image?.url ?? null,
    published: !!a.isPublished,
    publishedAt: a.publishedAt ?? null,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt ?? a.createdAt,
  };
}

export class ShopifyArticlesAdmin {
  private blogIdCache: string | null = null;

  constructor(private client: ShopifyAdminClient) {}

  /** The Journal blog's id. With `create`, makes the blog when the store doesn't have one. */
  private async blogId(create: boolean): Promise<string | null> {
    if (this.blogIdCache) return this.blogIdCache;
    const data: Json = await this.client.request(
      `query JournalBlog($q: String!) { blogs(first: 1, query: $q) { nodes { id } } }`,
      { q: `handle:${JOURNAL_BLOG_HANDLE}` },
    );
    let id: string | null = data.blogs.nodes[0]?.id ?? null;
    if (!id && create) {
      const made: Json = await this.client.request(
        `mutation MakeJournal($blog: BlogCreateInput!) { blogCreate(blog: $blog) { blog { id } userErrors { field message } } }`,
        { blog: { title: 'Journal', handle: JOURNAL_BLOG_HANDLE } },
      );
      const error = firstError(made.blogCreate.userErrors);
      if (error) throw new Error(`Could not create the Journal blog: ${error}`);
      id = made.blogCreate.blog?.id ?? null;
    }
    this.blogIdCache = id;
    return id;
  }

  async list(): Promise<AdminArticleSummary[]> {
    const blog = await this.blogId(false);
    if (!blog) return [];
    const data: Json = await this.client.request(
      `query JournalArticles($q: String!) {
        articles(first: 100, query: $q, sortKey: UPDATED_AT, reverse: true) { nodes { ${SUMMARY_FIELDS} } }
      }`,
      { q: `blog_id:${numericId(blog)}` },
    );
    return (data.articles.nodes as Json[]).map(toSummary);
  }

  async get(id: string): Promise<AdminArticle | null> {
    const data: Json = await this.client.request(
      `query JournalArticle($id: ID!) { article(id: $id) { ${SUMMARY_FIELDS} body summary blog { handle } } }`,
      { id },
    );
    const a = data.article as Json | null;
    // Only articles of the Journal blog are managed here.
    if (!a || a.blog?.handle !== JOURNAL_BLOG_HANDLE) return null;
    return { ...toSummary(a), body: a.body ?? '', summary: a.summary ?? '', imageAlt: a.image?.altText ?? '' };
  }

  async create(input: ArticleInput): Promise<{ id: string } | { error: string }> {
    const blogId = await this.blogId(true);
    if (!blogId) return { error: 'Shopify did not create the Journal blog.' };
    const data: Json = await this.client.request(
      `mutation ArticleCreate($article: ArticleCreateInput!) {
        articleCreate(article: $article) { article { id } userErrors { field message } }
      }`,
      {
        article: {
          blogId,
          title: input.title,
          body: textToArticleHtml(input.body),
          summary: summaryToHtml(input.summary),
          author: { name: input.author || DEFAULT_AUTHOR },
          tags: input.tags,
          image: { url: input.imageUrl, altText: input.imageAlt || input.title },
          isPublished: input.published,
        },
      },
    );
    const error = firstError(data.articleCreate.userErrors);
    if (error || !data.articleCreate.article) return { error: error ?? 'Shopify did not create the article.' };
    return { id: data.articleCreate.article.id };
  }

  async update(before: AdminArticle, input: ArticleInput): Promise<{ ok: true } | { error: string }> {
    const article: Json = {
      title: input.title,
      author: { name: input.author || DEFAULT_AUTHOR },
      tags: input.tags,
      isPublished: input.published,
    };
    // Only send the text when it was edited, so formatting made in Shopify survives.
    if (input.bodyChanged) article.body = textToArticleHtml(input.body);
    if (input.summaryChanged) article.summary = summaryToHtml(input.summary);
    // Only send the image when it changed: Shopify copies it again on every send.
    if (input.imageUrl !== before.imageUrl || input.imageAlt !== before.imageAlt) {
      article.image = { url: input.imageUrl, altText: input.imageAlt || input.title };
    }
    const data: Json = await this.client.request(
      `mutation ArticleUpdate($id: ID!, $article: ArticleUpdateInput!) {
        articleUpdate(id: $id, article: $article) { article { id } userErrors { field message } }
      }`,
      { id: before.id, article },
    );
    const error = firstError(data.articleUpdate.userErrors);
    return error ? { error } : { ok: true };
  }

  async setPublished(id: string, published: boolean): Promise<{ ok: true } | { error: string }> {
    const data: Json = await this.client.request(
      `mutation ArticleVisibility($id: ID!, $article: ArticleUpdateInput!) {
        articleUpdate(id: $id, article: $article) { article { id } userErrors { field message } }
      }`,
      { id, article: { isPublished: published } },
    );
    const error = firstError(data.articleUpdate.userErrors);
    return error ? { error } : { ok: true };
  }

  async remove(id: string): Promise<{ ok: true } | { error: string }> {
    const data: Json = await this.client.request(
      `mutation ArticleDelete($id: ID!) { articleDelete(id: $id) { deletedArticleId userErrors { field message } } }`,
      { id },
    );
    const error = firstError(data.articleDelete.userErrors);
    return error ? { error } : { ok: true };
  }
}

// lib/content/articles.ts
//
// Shared types and checks for Journal articles (Shopify blog posts) in the content admin.
// No server-only imports here, so client components can use the types and helpers.
//
// Articles live in Shopify's blog with the handle "news", the same blog the website's
// /journal page reads (lib/shopify/journal.ts).
import { z } from 'zod';
import { isImageUrl } from './links';

export const JOURNAL_BLOG_HANDLE = 'news';

/** An article as the admin shows it in its list. */
export interface AdminArticleSummary {
  id: string;
  handle: string;
  title: string;
  author: string;
  tags: string[];
  imageUrl: string | null;
  published: boolean;
  /** When it went (or goes) live. Null while it's a draft. */
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** One article with everything the editor needs. */
export interface AdminArticle extends AdminArticleSummary {
  /** Shopify's HTML for the article text. */
  body: string;
  /** Shopify's HTML for the short summary (the "excerpt" on Journal cards). */
  summary: string;
  imageAlt: string;
}

const plain = (max: number) => z.string().trim().max(max);

/** What the article editor sends to the server. */
export const ARTICLE_INPUT = z.object({
  title: plain(255).min(1, 'Give the article a title.'),
  /** Plain text with simple formatting (see textToArticleHtml). Only sent when it changed. */
  body: plain(100_000).min(1, 'Write the article before saving.'),
  bodyChanged: z.boolean(),
  summary: plain(1000),
  summaryChanged: z.boolean(),
  author: plain(100),
  tags: z.array(plain(40).min(1)).max(20, 'Use up to 20 topics.'),
  imageUrl: z
    .string()
    .trim()
    .max(1000)
    .refine((v) => v !== '', 'Add a cover image before saving.')
    .refine((v) => v === '' || isImageUrl(v), 'Upload the cover image again.'),
  imageAlt: plain(255),
  published: z.boolean(),
});
export type ArticleInput = z.infer<typeof ARTICLE_INPUT>;

export const isArticleGid = (v: unknown): v is string => typeof v === 'string' && /^gid:\/\/shopify\/Article\/\d+$/.test(v);

// --- Text <-> HTML ------------------------------------------------------------------------
// The editor is a plain text box with a few easy rules, so nobody has to write HTML:
//   a blank line starts a new paragraph       ## Heading       ### Smaller heading
//   - item   (a bulleted list)                1. item (a numbered list)
//   > quote                                    **bold**         [link text](https://…)

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Escapes a line, then applies **bold** and [text](https://link). */
function inline(text: string): string {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)\\]+|\/(?![\/\\])[^\s)\\]*)\)/g, (_m, label: string, href: string) => {
      const external = href.startsWith('https://');
      return `<a href="${href}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
    });
}

export function textToArticleHtml(text: string): string {
  const blocks = text.replace(/\r\n/g, '\n').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocks
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length === 1 && lines[0].startsWith('### ')) return `<h3>${inline(lines[0].slice(4))}</h3>`;
      if (lines.length === 1 && lines[0].startsWith('## ')) return `<h2>${inline(lines[0].slice(3))}</h2>`;
      if (lines.every((l) => /^[-*] /.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
      if (lines.every((l) => /^\d+[.)] /.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+[.)] /, ''))}</li>`).join('')}</ol>`;
      if (lines.every((l) => l.startsWith('>'))) return `<blockquote><p>${lines.map((l) => inline(l.replace(/^>\s?/, ''))).join('<br>')}</p></blockquote>`;
      return `<p>${lines.map(inline).join('<br>')}</p>`;
    })
    .join('\n');
}

const decode = (s: string) =>
  s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** Shopify's article HTML back to the editor's plain text (close enough to edit). */
export function articleHtmlToText(html: string): string {
  let s = html.replace(/\r?\n\s*/g, ' ');
  s = s.replace(/<h[1-2][^>]*>([\s\S]*?)<\/h[1-2]>/gi, '\n\n## $1\n\n');
  s = s.replace(/<h[3-6][^>]*>([\s\S]*?)<\/h[3-6]>/gi, '\n\n### $1\n\n');
  s = s.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_m, inner: string) => {
    let n = 0;
    return `\n\n${inner.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_x, li: string) => `${++n}. ${li.trim()}\n`)}\n\n`;
  });
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n');
  s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, inner: string) => {
    const text = inner.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p[^>]*>/gi, '\n').replace(/<\/?p[^>]*>/gi, '').trim();
    return `\n\n${text.split('\n').map((l) => `> ${l.trim()}`).join('\n')}\n\n`;
  });
  s = s.replace(/<(strong|b)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi, '**$3**');
  s = s.replace(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(p|div|ul|ol)>/gi, '\n\n');
  s = s.replace(/<[^>]*>/g, '');
  return decode(s)
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Plain text summary to Shopify HTML, and back. */
export const summaryToHtml = (text: string) => (text.trim() ? `<p>${esc(text.trim()).replace(/\n+/g, ' ')}</p>` : '');
export const summaryToText = (html: string) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

/** About 200 words a minute, like the Journal page. */
export function readingMinutes(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

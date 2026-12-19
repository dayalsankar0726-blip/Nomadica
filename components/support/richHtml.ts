// components/support/richHtml.ts
//
// Helpers for showing page text (built-in or saved in Shopify) inside the designed page shells:
// split the HTML at its headings into sections (for the policy table of contents and the FAQ
// accordions), make email addresses clickable and format "Last updated" dates.
// The HTML passed in must already be safe: built-in text from textToArticleHtml (escaped), or
// Shopify's HTML after sanitizeDescriptionHtml (see lib/shopify/site-pages.ts).

const decode = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** Visible text of an HTML snippet. */
export function htmlText(html: string): string {
  return decode(html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

/** Anchor id from a heading: "Cancelling or changing an order" → "cancelling-or-changing-an-order". */
export function slugify(text: string): string {
  return text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";
}

/** Turns plain email addresses in the text (not inside tags or links) into mailto links. */
export function linkEmails(html: string): string {
  let inLink = 0;
  return html
    .split(/(<[^>]*>)/)
    .map((part) => {
      if (part.startsWith("<")) {
        if (/^<a[\s>]/i.test(part)) inLink++;
        else if (/^<\/a>/i.test(part)) inLink = Math.max(0, inLink - 1);
        return part;
      }
      if (inLink) return part;
      return part.replace(/(^|[^\w.+-])([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g, (_m, pre: string, email: string) => `${pre}<a href="mailto:${email}">${email}</a>`);
    })
    .join("");
}

export interface HtmlPart {
  id: string;
  title: string;
  html: string;
}

/** Splits HTML at each <hN> heading: the text before the first one, then one part per heading. */
export function splitAtHeadings(html: string, level: 2 | 3): { lead: string; parts: HtmlPart[] } {
  const re = new RegExp(`<h${level}(?:\\s[^>]*)?>([\\s\\S]*?)</h${level}>`, "gi");
  const parts: HtmlPart[] = [];
  const used = new Set<string>();
  let lead = "";
  let last = 0;
  let current: { title: string } | null = null;
  const push = (body: string) => {
    if (!current) {
      lead = body.trim();
      return;
    }
    let id = slugify(current.title);
    for (let n = 2; used.has(id); n++) id = `${slugify(current.title)}-${n}`;
    used.add(id);
    parts.push({ id, title: current.title, html: body.trim() });
  };
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    push(html.slice(last, m.index));
    current = { title: htmlText(m[1]) };
    last = re.lastIndex;
  }
  push(html.slice(last));
  return { lead, parts };
}

/** Policy text: intro, an optional "At a glance" box and the numbered sections. */
export function policyParts(html: string): { lead: string; summary: string | null; sections: HtmlPart[] } {
  const { lead, parts } = splitAtHeadings(html, 2);
  const first = parts[0];
  if (first && /^at a glance$/i.test(first.title)) return { lead, summary: first.html, sections: parts.slice(1) };
  return { lead, summary: null, sections: parts };
}

export interface FaqItem {
  question: string;
  answerHtml: string;
  /** Plain text for the FAQPage structured data (link-only lines left out). */
  answer: string;
}
export interface FaqGroup {
  id: string;
  title: string;
  /** Text under the topic heading, before its first question. */
  lead: string;
  items: FaqItem[];
}

/** FAQ text: "## Topic" headings, each with "### Question" headings followed by the answer. */
export function faqParts(html: string): { lead: string; groups: FaqGroup[] } {
  const { lead, parts } = splitAtHeadings(html, 2);
  const groups = parts.map((g) => {
    const inner = splitAtHeadings(g.html, 3);
    return {
      id: g.id,
      title: g.title,
      lead: inner.lead,
      items: inner.parts.map((q) => ({
        question: q.title,
        answerHtml: q.html,
        answer: htmlText(q.html.replace(/<p>(?:\s*(?:<a\s[^>]*>[\s\S]*?<\/a>|·)\s*)+<\/p>/gi, "")),
      })),
    };
  });
  return { lead, groups };
}

/** "14 November 2026" (India time), or null for a missing or bad date. */
export function formatUpdated(iso: string | null | undefined): string | null {
  if (!iso || Number.isNaN(Date.parse(iso))) return null;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}

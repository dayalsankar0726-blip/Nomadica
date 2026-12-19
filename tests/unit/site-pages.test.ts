import { beforeEach, describe, expect, it } from 'vitest';
import { articleHtmlToText, textToArticleHtml } from '@/lib/content/articles';
import { SITE_PAGES, defaultPageText, defaultPageTitle, pageDef, policyDef, sitePageDef } from '@/lib/content/default-pages';
import { DEFAULT_SITE_SETTINGS, policyInfo, siteInfo } from '@/lib/settings/site-settings';
import { policyFacts } from '@/components/support/policyFacts';
import { faqParts, formatUpdated, linkEmails, policyParts, slugify } from '@/components/support/richHtml';
import { getPageContent, getPolicyContent, resetSitePagesMemory, sitePagesInMemory, writeSitePage } from '@/lib/shopify/site-pages';

const ctx = { site: siteInfo(DEFAULT_SITE_SETTINGS), policy: policyInfo(DEFAULT_SITE_SETTINGS) };
const custom = {
  site: siteInfo({ ...DEFAULT_SITE_SETTINGS, contact: { ...DEFAULT_SITE_SETTINGS.contact, supportEmail: 'help@example.com' } }),
  policy: policyInfo({ ...DEFAULT_SITE_SETTINGS, rules: { ...DEFAULT_SITE_SETTINGS.rules, shippingFee: 149, returnDays: 7, freeShippingThreshold: 2500 } }),
};

describe('pages & policies list', () => {
  it('has the seven pages with unique keys', () => {
    expect(SITE_PAGES.map((p) => p.key)).toEqual(['about', 'sustainability', 'faq', 'privacy-policy', 'return-policy', 'shipping-policy', 'terms']);
    expect(sitePageDef('nope')).toBeNull();
    expect(policyDef('REFUND_POLICY').path).toBe('/support/return-policy');
    expect(pageDef('faq').path).toBe('/support/faq');
  });
});

describe('policy facts', () => {
  it('uses the saved shop rules', () => {
    const f = policyFacts(custom.policy);
    expect(f.SHIPPING_FEE_TEXT).toContain('149');
    expect(f.SHIPPING_FEE_TEXT).toContain('2,500');
    expect(f.RETURN_WINDOW_TEXT).toBe('You can request a return within 7 days of delivery.');
  });
});

describe('built-in text', () => {
  it('has text and a title for every page', () => {
    for (const p of SITE_PAGES) {
      expect(defaultPageText(p.key, ctx).length).toBeGreaterThan(100);
      expect(defaultPageTitle(p.key, ctx)).not.toBe('');
    }
  });

  it('follows Website details', () => {
    expect(defaultPageText('shipping-policy', custom)).toContain('149');
    expect(defaultPageText('return-policy', custom)).toContain('within 7 days of delivery');
    expect(defaultPageText('faq', custom)).toContain('help@example.com');
    expect(defaultPageText('about', custom)).toContain('7-Day Returns');
    expect(defaultPageText('faq', custom)).not.toContain(ctx.site.supportEmail);
  });

  it('survives a trip through Shopify HTML unchanged, so editing saved text is stable', () => {
    for (const p of SITE_PAGES) {
      const text = defaultPageText(p.key, ctx);
      expect(articleHtmlToText(textToArticleHtml(text))).toBe(text);
    }
  });

  it('splits a policy into summary and sections', () => {
    const { lead, summary, sections } = policyParts(textToArticleHtml(defaultPageText('shipping-policy', ctx)));
    expect(lead).toBe('');
    expect(summary).toContain('<li>');
    expect(sections[0]).toMatchObject({ id: 'where-we-ship', title: 'Where we ship' });
    const returns = policyParts(textToArticleHtml(defaultPageText('return-policy', ctx)));
    expect(returns.lead).toContain('Please read this policy');
    // Shipping and the FAQ link to this anchor.
    expect(returns.sections.map((s) => s.id)).toContain('cancelling-or-changing-an-order');
  });

  it('turns the FAQ into topics and questions', () => {
    const { groups } = faqParts(textToArticleHtml(defaultPageText('faq', ctx)));
    expect(groups.map((g) => g.title)).toEqual(['Orders & cancellation', 'Shipping & delivery', 'Returns & refunds', 'Payments & cash on delivery', 'Sizing', 'Account']);
    const first = groups[0].items[0];
    expect(first.question).toBe('Can I cancel my order?');
    expect(first.answerHtml).toContain('href="/account/orders"');
    expect(first.answer).not.toContain('Go to My Orders');
    expect(first.answer).toContain('until it is packed');
  });
});

describe('html helpers', () => {
  it('links plain email addresses but not ones already in a link', () => {
    expect(linkEmails('<p>Email a.b@example.com.</p>')).toBe('<p>Email <a href="mailto:a.b@example.com">a.b@example.com</a>.</p>');
    const linked = '<p><a href="mailto:x@y.com">x@y.com</a></p>';
    expect(linkEmails(linked)).toBe(linked);
  });

  it('makes anchor ids and dates', () => {
    expect(slugify("Children's privacy")).toBe('children-s-privacy');
    expect(formatUpdated('2026-11-14T10:00:00Z')).toBe('14 November 2026');
    expect(formatUpdated('nope')).toBeNull();
  });
});

describe('saved text (memory, development without Shopify keys)', () => {
  beforeEach(() => {
    delete process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
    resetSitePagesMemory();
  });

  it('shows built-in text until something is saved, and sanitises what is saved', async () => {
    expect(sitePagesInMemory()).toBe(true);
    expect(await getPolicyContent('PRIVACY_POLICY')).toBeNull();
    await writeSitePage('demo', policyDef('PRIVACY_POLICY'), { title: '', bodyHtml: '<p>Hi<script>alert(1)</script></p>', published: true });
    const saved = await getPolicyContent('PRIVACY_POLICY');
    expect(saved?.bodyHtml).toBe('<p>Hi</p>');
    // An empty body removes the policy again.
    await writeSitePage('demo', policyDef('PRIVACY_POLICY'), { title: '', bodyHtml: '', published: true });
    expect(await getPolicyContent('PRIVACY_POLICY')).toBeNull();
  });

  it('uses a page only while it is shown on the website', async () => {
    await writeSitePage('demo', pageDef('about'), { title: 'Our story', bodyHtml: '<p>Text</p>', published: false });
    expect(await getPageContent('about')).toBeNull();
    await writeSitePage('demo', pageDef('about'), { title: 'Our story', bodyHtml: null, published: true });
    expect(await getPageContent('about')).toMatchObject({ title: 'Our story', bodyHtml: '<p>Text</p>' });
  });
});

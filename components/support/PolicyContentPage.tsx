// components/support/PolicyContentPage.tsx
//
// A store policy page (Privacy, Returns, Shipping, Terms). The text is the policy saved in
// Shopify (edited in the dashboard under Pages & policies), or the built-in text from
// lib/content/default-pages.ts until one is saved. Either way it is split at its "##" headings
// into the numbered sections and table of contents, with "At a glance" as the summary box.
import { textToArticleHtml } from "@/lib/content/articles";
import { defaultPageText, policyDef, type PolicyType } from "@/lib/content/default-pages";
import { getSiteInfo } from "@/lib/settings/server";
import { getPolicyContent } from "@/lib/shopify/site-pages";
import PolicyLayout, { RichText, type PolicySection } from "./PolicyLayout";
import { POLICY_LAST_UPDATED } from "./policyFacts";
import { formatUpdated, linkEmails, policyParts } from "./richHtml";

export default async function PolicyContentPage({ type, title, intro }: { type: PolicyType; title: string; intro: string }) {
  const def = policyDef(type);
  const [{ site, policy }, saved] = await Promise.all([getSiteInfo(), getPolicyContent(type)]);
  const html = linkEmails(saved ? saved.bodyHtml : textToArticleHtml(defaultPageText(def.key, { site, policy })));
  const { lead, summary, sections } = policyParts(html);
  const lastUpdated = saved ? formatUpdated(saved.updatedAt) ?? undefined : POLICY_LAST_UPDATED;

  const policySections: PolicySection[] = sections.map((s) => ({ id: s.id, title: s.title, content: <RichText html={s.html} /> }));

  return (
    <PolicyLayout
      title={title}
      intro={intro}
      summary={summary ? <RichText html={summary} /> : undefined}
      sections={policySections}
      showToc={policySections.length > 1}
      lastUpdated={lastUpdated}
    >
      {lead && (
        <div style={{ marginBottom: "2.5rem" }}>
          <RichText html={lead} />
        </div>
      )}
    </PolicyLayout>
  );
}

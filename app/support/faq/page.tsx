// app/support/faq/page.tsx
//
// The questions are the Shopify page "faq" (edited in the dashboard: Pages & policies), or the
// built-in text in lib/content/default-pages.ts until one is saved and shown. Every built-in
// answer comes from the shop rules in Website details or the published policies; don't add
// answers that aren't backed by a policy.
//
// Text format: "## Topic" headings, each with "### Question" headings followed by the answer.
import PolicyLayout, { RichText } from "@/components/support/PolicyLayout";
import { POLICY_LAST_UPDATED } from "@/components/support/policyFacts";
import { faqParts, formatUpdated, linkEmails } from "@/components/support/richHtml";
import { textToArticleHtml } from "@/lib/content/articles";
import { defaultPageText, defaultPageTitle } from "@/lib/content/default-pages";
import { getFaqSchema } from "@/lib/schema/faq";
import { getSiteInfo } from "@/lib/settings/server";
import { getPageContent } from "@/lib/shopify/site-pages";

export default async function FAQPage() {
  const [{ site, policy }, saved] = await Promise.all([getSiteInfo(), getPageContent("faq")]);
  const ctx = { site, policy };
  const html = linkEmails(saved ? saved.bodyHtml : textToArticleHtml(defaultPageText("faq", ctx)));
  const { lead, groups } = faqParts(html);
  const schema = getFaqSchema(groups.flatMap((g) => g.items.map(({ question, answer }) => ({ question, answer }))));

  return (
    <PolicyLayout
      title={saved?.title || defaultPageTitle("faq", ctx)}
      intro="Quick answers about orders, shipping, returns, payments and your account."
      lastUpdated={saved ? formatUpdated(saved.updatedAt) ?? undefined : POLICY_LAST_UPDATED}
    >
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
        />
      )}

      {lead && (
        <div style={{ marginBottom: "2rem" }}>
          <RichText html={lead} />
        </div>
      )}

      {groups.length > 1 && (
        <nav aria-label="FAQ topics" style={{ marginBottom: "2rem" }}>
          <ul className="flex flex-wrap gap-2 list-none p-0 m-0">
            {groups.map((g) => (
              <li key={g.id}>
                <a
                  href={`#${g.id}`}
                  className="inline-block rounded border border-[#6B4E37] px-3 py-1.5 text-xs font-semibold text-[#6B4E37] no-underline hover:bg-[#F3EDE6]"
                >
                  {g.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {groups.map((group) => (
        <section key={group.id} id={group.id} aria-labelledby={`${group.id}-heading`} style={{ marginBottom: "2.5rem", scrollMarginTop: "90px" }}>
          <h2
            id={`${group.id}-heading`}
            style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: "1.35rem",
              fontWeight: 600,
              color: "#1E1E1E",
              margin: "0 0 1rem",
              borderBottom: "1px solid #6B4E37",
              paddingBottom: "0.5rem",
            }}
          >
            {group.title}
          </h2>
          {group.lead && (
            <div style={{ marginBottom: "1rem" }}>
              <RichText html={group.lead} />
            </div>
          )}
          <div className="flex flex-col gap-3">
            {group.items.map((faq, i) => (
              // Native <details>/<summary>: keyboard accessible and announces expanded/collapsed.
              <details key={`${i}-${faq.question}`} className="group rounded-lg border border-black/10 bg-white">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-semibold text-[#1E1E1E] hover:bg-[#F7F3EE] [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <span aria-hidden="true" className="text-lg leading-none text-[#6B4E37] group-open:rotate-45 transition-transform">
                    +
                  </span>
                </summary>
                <div className="border-t border-black/10 bg-[#FBF9F7] p-4">
                  <RichText html={faq.answerHtml} />
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </PolicyLayout>
  );
}

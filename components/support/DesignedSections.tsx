// components/support/DesignedSections.tsx
//
// Shows page text saved in the dashboard in the same design as the built-in About page, so
// editing the words never turns the page into a plain document:
//  - each "## Heading" starts a section with a large centred title, on alternating
//    light / warm-grey bands;
//  - inside a section, "### Sub-headings" become cards (on grey bands) or a two-column
//    checklist (on light bands), like "What We Stand For" and "Why Choose Nomadica";
//  - anything else is shown as a readable column of paragraphs.
// The HTML must already be safe (sanitised Shopify HTML or escaped built-in text).
import { Check, Compass, Leaf, Sparkles } from "lucide-react";
import { RichText } from "@/components/support/PolicyLayout";
import { linkEmails, splitAtHeadings } from "@/components/support/richHtml";

const ICONS = [Sparkles, Leaf, Compass];
const heading = { fontFamily: "'Playfair Display', serif", color: "#1E1E1E" } as const;
const body = { fontSize: "1.063rem", color: "rgba(30,30,30,0.8)", lineHeight: 1.9 } as const;

function Cards({ items }: { items: { id: string; title: string; html: string }[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8" style={{ maxWidth: "800px", margin: "0 auto" }}>
      {items.map((item, i) => {
        const Icon = ICONS[i % ICONS.length];
        return (
          <div
            key={item.id}
            style={{
              backgroundColor: "#FFFFFF",
              border: "1px solid rgba(0,0,0,0.06)",
              borderRadius: "12px",
              padding: "2.5rem 2rem",
              textAlign: "center",
              boxShadow: "rgba(0, 0, 0, 0.08) 0px 4px 12px",
            }}
          >
            <div style={{ display: "inline-flex", marginBottom: "1.5rem" }}>
              <Icon size={36} aria-hidden="true" style={{ color: "#5E6B53" }} />
            </div>
            <h3 style={{ ...heading, fontSize: "1.35rem", fontWeight: 600, margin: "0 0 1rem" }}>{item.title}</h3>
            <div style={{ fontSize: "0.938rem", color: "rgba(30,30,30,0.8)", lineHeight: 1.7 }}>
              <RichText html={linkEmails(item.html)} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Checklist({ items }: { items: { id: string; title: string; html: string }[] }) {
  return (
    <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-8 list-none p-0" style={{ maxWidth: "1000px", margin: "0 auto" }}>
      {items.map((item) => (
        <li key={item.id} style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
          <Check size={22} strokeWidth={3} aria-hidden="true" style={{ color: "#6B4E37", flexShrink: 0, marginTop: "0.2rem" }} />
          <div>
            <h3 style={{ fontSize: "1.125rem", fontWeight: 600, color: "#1E1E1E", margin: "0 0 0.4rem" }}>{item.title}</h3>
            <div style={{ fontSize: "0.938rem", color: "rgba(30,30,30,0.8)", lineHeight: 1.6 }}>
              <RichText html={linkEmails(item.html)} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DesignedSections({ html }: { html: string }) {
  const { lead, parts } = splitAtHeadings(html, 2);
  const sections = [...(lead ? [{ id: "intro", title: "", html: lead }] : []), ...parts];

  return (
    <>
      {sections.map((section, i) => {
        const shaded = i % 2 === 1;
        const { lead: intro, parts: items } = splitAtHeadings(section.html, 3);
        return (
          <section
            key={section.id}
            id={section.title ? section.id : undefined}
            className="px-4 sm:px-6"
            style={{ backgroundColor: shaded ? "#F5F2EE" : undefined, paddingTop: "4rem", paddingBottom: "4rem" }}
          >
            {section.title && (
              <h2
                style={{
                  ...heading,
                  fontSize: shaded ? "2rem" : "clamp(2rem, 4vw, 2.625rem)",
                  fontWeight: shaded ? 600 : 400,
                  textAlign: "center",
                  margin: items.length && intro ? "0 0 0.5rem" : "0 0 2rem",
                }}
              >
                {section.title}
              </h2>
            )}
            {items.length > 0 ? (
              <>
                {intro && (
                  <div style={{ fontSize: "0.95rem", color: "rgba(30,30,30,0.75)", textAlign: "center", marginBottom: "3rem" }}>
                    <RichText html={linkEmails(intro)} />
                  </div>
                )}
                {shaded ? <Cards items={items} /> : <Checklist items={items} />}
              </>
            ) : (
              <div style={{ ...body, maxWidth: "800px", margin: "0 auto" }}>
                <RichText html={linkEmails(section.html)} />
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}

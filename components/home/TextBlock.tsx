import Link from "next/link";
import type { SectionData } from "@/lib/content/sections";
import { safeHref } from "@/lib/content/links";

/** A heading, a paragraph and an optional button. Managed in /admin. */
export function TextBlock({ heading, body, buttonText, buttonHref, align }: SectionData<"text_block">) {
  const paragraphs = body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <section className="text-block" style={{ textAlign: align }}>
      <div className="text-block-inner" style={{ marginInline: align === "center" ? "auto" : undefined }}>
        <h2>{heading}</h2>
        {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        {buttonText && buttonHref && (
          <Link href={safeHref(buttonHref)} className="text-block-button">{buttonText}</Link>
        )}
      </div>
      <style>{`
        .text-block { padding: 4rem 1.5rem; background: #FAF9F7; }
        .text-block-inner { max-width: 760px; }
        .text-block h2 { font-family: 'Playfair Display', serif; font-size: clamp(2rem, 3.5vw, 2.5rem); font-weight: 600; color: #1E1E1E; margin: 0 0 1rem; line-height: 1.15; }
        .text-block p { font-family: 'Montserrat', sans-serif; font-size: 1rem; line-height: 1.7; color: rgba(30,30,30,0.8); margin: 0 0 1rem; white-space: pre-line; }
        .text-block-button { display: inline-flex; align-items: center; min-height: 44px; margin-top: 0.5rem; padding: 0.65rem 1.5rem; border-radius: 4px; background: #6B4E37; color: #FFFFFF; text-decoration: none; font-family: 'Montserrat', sans-serif; font-size: 0.8125rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
        .text-block-button:hover { background: #553D2B; }
        .text-block-button:focus-visible { outline: 3px solid #6B4E37; outline-offset: 3px; }
      `}</style>
    </section>
  );
}

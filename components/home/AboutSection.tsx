import Link from "next/link";
import Image from "next/image";
import { DEFAULT_ABOUT, type SectionData } from "@/lib/content/sections";
import { isImageUrl, isSafeHref } from "@/lib/content/links";

type AboutData = SectionData<"about">;

const PARAGRAPH_STYLE: React.CSSProperties = {
  fontFamily: "'Montserrat', sans-serif",
  fontSize: "0.95rem",
  color: "rgba(30, 30, 30, 0.7)",
  lineHeight: 1.8,
  margin: 0,
};

/** A paragraph with the first match of `linkText` turned into a link. */
function Paragraph({ text, linkText, linkHref, last }: { text: string; linkText: string; linkHref: string; last: boolean }) {
  const at = linkText && isSafeHref(linkHref) ? text.indexOf(linkText) : -1;
  return (
    <p style={{ ...PARAGRAPH_STYLE, ...(last ? { marginBottom: "0.5rem" } : null) }}>
      {at === -1 ? text : (
        <>
          {text.slice(0, at)}
          <Link href={linkHref} style={{ color: "#6B4E37", textDecoration: "underline", textUnderlineOffset: "3px" }}>
            {linkText}
          </Link>
          {text.slice(at + linkText.length)}
        </>
      )}
    </p>
  );
}

/** The brand story block, edited in the dashboard (Home page → About Nomadica). */
export function AboutSection(props: Partial<AboutData>) {
  const d: AboutData = { ...DEFAULT_ABOUT, ...props };
  const image = isImageUrl(d.image) ? d.image : DEFAULT_ABOUT.image;
  const paragraphs = d.paragraphs.filter((p) => p.trim());
  const showButton = !!d.buttonText.trim() && isSafeHref(d.buttonHref);
  return (
    <section aria-labelledby="home-about-title" style={{ backgroundColor: "#F5F3F0", padding: "clamp(2rem, 5vw, 5rem) 1.5rem" }}>
      <style>{`
        .about-feature { display: flex; flex-direction: column; gap: 0.25rem; }
        .about-feature > span:first-child { flex: none; }
        @media (min-width: 640px) {
          .about-feature { flex-direction: row; align-items: flex-start; gap: 1.5rem; }
          .about-feature > span:first-child { flex: 0 0 160px; }
        }
        .about-cta { background-color: #6B4E37; transition: background-color 0.3s ease; }
        .about-cta:hover { background-color: #553D2B; }
      `}</style>
      <div
        className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-16 items-center"
        style={{
          maxWidth: "1400px",
          margin: "0 auto",
        }}
      >
        {/* Left Column: Image */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "clamp(250px, 34vw, 570px)",
            borderRadius: "8px",
            overflow: "hidden",
          }}
        >
          <Image
            src={image}
            alt={d.imageAlt}
            fill
            sizes="(max-width: 768px) 100vw, 45vw"
            style={{ objectFit: "cover" }}
          />
        </div>

        {/* Right Column: Content */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <h2
            id="home-about-title"
            style={{
              fontFamily: "'Playfair Display', sans-serif",
              fontSize: "clamp(2rem, 3.5vw, 2.5rem)",
              fontWeight: 600,
              color: "#1E1E1E",
              lineHeight: 1.4,
              letterSpacing: "-0.01em",
              margin: 0,
            }}
          >
            {d.heading}
          </h2>

          {paragraphs.map((text, i) => (
            <Paragraph key={i} text={text} linkText={d.linkText} linkHref={d.linkHref} last={i === paragraphs.length - 1} />
          ))}

          {d.features.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", marginBottom: "1rem" }}>
              {d.features.map((f, i) => (
                <div
                  key={i}
                  className="about-feature"
                  style={{
                    paddingLeft: "1rem",
                    borderLeft: "2px solid #c4a77d",
                  }}
                >
                  <span
                    style={{
                      fontFamily: "'Playfair Display', serif",
                      fontSize: "1.2rem",
                      fontWeight: 600,
                      color: "#1E1E1E",
                      lineHeight: 1.2,
                    }}
                  >
                    {f.title}
                  </span>
                  {f.text && (
                    <span
                      style={{
                        fontFamily: "'Montserrat', sans-serif",
                        fontSize: "0.9rem",
                        color: "rgba(30, 30, 30, 0.75)",
                        lineHeight: 1.4,
                      }}
                    >
                      {f.text}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {showButton && (
          <div>
            <Link
              href={d.buttonHref}
              className="about-cta"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
                color: "#FFFFFF",
                textDecoration: "none",
                borderRadius: "4px",
                padding: "0.85rem 2rem",
                fontFamily: "'Montserrat', sans-serif",
                fontSize: "0.8125rem",
                fontWeight: 600,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              {d.buttonText}
            </Link>
          </div>
          )}
        </div>
      </div>
    </section>
  );
}

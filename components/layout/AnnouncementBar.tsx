"use client";
// The strip above the header, written in the dashboard (Logo & banners). Not on checkout,
// where the header is kept quiet on purpose.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSiteSettings } from "@/lib/settings/SiteSettingsProvider";

export default function AnnouncementBar() {
  const { on, text, link } = useSiteSettings().settings.announcement;
  const pathname = usePathname();
  if (!on || !text || pathname?.startsWith("/checkout")) return null;
  return (
    <aside
      aria-label="Announcement"
      style={{ background: "#6B4E37", color: "#FFFFFF", fontFamily: "var(--font-body), sans-serif", fontSize: "0.875rem", fontWeight: 600, lineHeight: 1.4, textAlign: "center", padding: "0.625rem 1rem", overflowWrap: "anywhere" }}
    >
      {link ? <Link href={link} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: "3px" }}>{text}</Link> : text}
    </aside>
  );
}

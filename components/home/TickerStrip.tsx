"use client";
import { policyFacts } from "@/components/support/policyFacts";
import { Shirt, Truck, Compass, type LucideIcon } from "lucide-react";
import { formatINR } from "@/lib/pricing";
import { useSiteSettings } from "@/lib/settings/SiteSettingsProvider";
import { DEFAULT_TICKER, fillTickerText, type SectionData } from "@/lib/content/sections";

/**
 * Brand highlights strip, edited in the dashboard (Home page → Highlights strip). Rendered as
 * real text rather than the old Strip.jpg artwork so screen readers can read it.
 * "{freeShipping}" in an item shows the free-shipping amount saved in Website details.
 */
const ICONS: Record<SectionData<"ticker">["items"][number]["icon"], LucideIcon | null> = {
  none: null,
  shirt: Shirt,
  truck: Truck,
  compass: Compass,
};

type Item = { icon: LucideIcon | null; text: string };

function Group({ items, hidden }: { items: Item[]; hidden?: boolean }) {
  return (
    <ul
      aria-hidden={hidden || undefined}
      style={{ display: "flex", alignItems: "center", listStyle: "none", margin: 0, padding: 0, flexShrink: 0 }}
    >
      {items.map(({ icon: Icon, text }, i) => (
        <li
          key={i}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.625rem",
            padding: "0 2.5rem",
            whiteSpace: "nowrap",
            fontFamily: "'Playfair Display', serif",
            fontSize: "clamp(0.95rem, 1.6vw, 1.25rem)",
            fontWeight: 600,
            color: "#1E1E1E",
          }}
        >
          {Icon && <Icon aria-hidden="true" size={26} color="#C2410C" strokeWidth={2} />}
          {text}
        </li>
      ))}
    </ul>
  );
}

export function TickerStrip({ items = DEFAULT_TICKER.items }: Partial<SectionData<"ticker">>) {
  const { policy } = useSiteSettings();
  const freeShipping = policyFacts(policy).FREE_ALWAYS ? null : formatINR(policy.freeShippingThreshold);
  const shown: Item[] = items.map((it) => ({ icon: ICONS[it.icon] ?? null, text: fillTickerText(it.text, freeShipping) }));
  return (
    <div
      className="ticker-strip"
      aria-label="Why Nomadica"
      role="region"
      style={{
        width: "100%",
        overflow: "hidden",
        backgroundColor: "#F8EFE2",
        borderTop: "1px solid rgba(0,0,0,0.04)",
        borderBottom: "1px solid rgba(0,0,0,0.04)",
        position: "relative",
        height: "60px",
        display: "flex",
        alignItems: "center",
      }}
    >
      {/* Four copies so the loop never shows a gap; only the first is read aloud. */}
      <div className="ticker-track" style={{ display: "flex", width: "max-content" }}>
        <Group items={shown} />
        <Group items={shown} hidden />
        <Group items={shown} hidden />
        <Group items={shown} hidden />
      </div>

      <style>{`
        .ticker-track { animation: marquee-right-strip 40s linear infinite; }
        .ticker-strip:hover .ticker-track,
        .ticker-strip:focus-within .ticker-track { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) {
          .ticker-track { animation: none; transform: none; }
        }
        @keyframes marquee-right-strip {
          0% { transform: translateX(-50%); }
          100% { transform: translateX(0%); }
        }
      `}</style>
    </div>
  );
}

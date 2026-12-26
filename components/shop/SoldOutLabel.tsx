// The "Sold out" mark on a product photo, the same on every card. Put it inside the
// (position: relative) photo box and spread SOLD_OUT_PHOTO on the photo's style to fade it.
import type { CSSProperties } from "react";
import { COLORS, FONTS, RADIUS } from "./tokens";

export const SOLD_OUT_PHOTO: CSSProperties = { opacity: 0.5, filter: "grayscale(0.4)" };

export function SoldOutLabel({ small }: { small?: boolean }) {
  return (
    <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", zIndex: 2 }}>
      <span
        style={{
          backgroundColor: COLORS.charcoal,
          color: "#FFFFFF",
          fontFamily: FONTS.sans,
          fontSize: small ? "0.6875rem" : "0.8125rem",
          fontWeight: 700,
          letterSpacing: small ? "0.02em" : "0.1em",
          textTransform: "uppercase",
          whiteSpace: "nowrap",
          padding: small ? "0.25rem 0.4rem" : "0.5rem 1rem",
          borderRadius: RADIUS.control,
        }}
      >
        Sold out
      </span>
    </span>
  );
}

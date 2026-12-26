// components/layout/DemoBanner.tsx
//
// Strip across the top of every page while the live site runs the demo preview
// (sample products, no Shopify keys yet). Renders nothing otherwise.
import { demoPreviewEnabled } from "@/lib/devMocks";

export default function DemoBanner() {
  if (!demoPreviewEnabled()) return null;
  return (
    <div
      role="note"
      style={{
        background: "#2b211a",
        color: "#f7f2ec",
        fontSize: 13,
        lineHeight: 1.4,
        textAlign: "center",
        padding: "8px 16px",
      }}
    >
      <strong>Demo preview.</strong> Products shown are samples and checkout is turned off.
    </div>
  );
}

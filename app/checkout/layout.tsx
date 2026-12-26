// app/checkout/layout.tsx
// Server layout so the (client) checkout page gets its own title. Not indexed.
import type { Metadata } from "next";
import Link from "next/link";
import { constructMetadata } from "@/lib/seo/metadata";
import { demoPreviewEnabled } from "@/lib/devMocks";

export const metadata: Metadata = constructMetadata({
  title: "Checkout | Nomadica",
  description: "Enter your delivery details and pay securely.",
  path: "/checkout",
  noIndex: true,
});

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  if (demoPreviewEnabled()) {
    return (
      <section style={{ maxWidth: 560, margin: "0 auto", padding: "80px 16px", textAlign: "center" }}>
        <h1 style={{ fontFamily: "var(--font-heading)", fontSize: 32, marginBottom: 12 }}>Checkout is off in the demo</h1>
        <p style={{ color: "#6b625a", marginBottom: 28 }}>
          This is a preview of the Nomadica store with sample products. Ordering opens once the store goes live.
        </p>
        <Link href="/shop" className="btn-primary" style={{ display: "inline-block", padding: "12px 28px" }}>
          Keep browsing
        </Link>
      </section>
    );
  }
  return children;
}

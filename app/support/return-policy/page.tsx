// app/support/return-policy/page.tsx
//
// The text is Shopify's Refund policy (edited in the dashboard: Pages & policies), or the
// built-in text in lib/content/default-pages.ts until one is saved. The built-in text uses the
// shop rules (return window, refund days) saved in Website details.
import PolicyContentPage from "@/components/support/PolicyContentPage";

export default function ReturnPolicyPage() {
  return (
    <PolicyContentPage
      type="REFUND_POLICY"
      title="Returns & Refunds"
      intro="How returns, exchanges, refunds and cancellations work at Nomadica."
    />
  );
}

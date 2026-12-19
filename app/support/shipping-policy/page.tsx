// app/support/shipping-policy/page.tsx
//
// The text is Shopify's Shipping policy (edited in the dashboard: Pages & policies), or the
// built-in text in lib/content/default-pages.ts until one is saved. The built-in text uses the
// shop rules (shipping fee, free-shipping amount, delivery days) saved in Website details.
import PolicyContentPage from "@/components/support/PolicyContentPage";

export default function ShippingPolicyPage() {
  return (
    <PolicyContentPage
      type="SHIPPING_POLICY"
      title="Shipping Policy"
      intro="Where we ship, what it costs and how long it takes."
    />
  );
}

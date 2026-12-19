// app/support/privacy-policy/page.tsx
//
// The text is Shopify's Privacy policy (edited in the dashboard: Pages & policies), or the
// built-in text in lib/content/default-pages.ts until one is saved.
//
// NOTE FOR LEGAL REVIEW: the built-in policy still cites only the IT Act, 2000 and the 2011 SPDI
// Rules. It has not been reviewed against the Digital Personal Data Protection Act, 2023 (DPDP
// Act) and its rules, or for cookie-consent requirements. Have a lawyer update the legal wording.
import PolicyContentPage from "@/components/support/PolicyContentPage";

export default function PrivacyPolicyPage() {
  return (
    <PolicyContentPage
      type="PRIVACY_POLICY"
      title="Privacy Policy"
      intro="How Nomadica collects, uses and protects your personal information."
    />
  );
}

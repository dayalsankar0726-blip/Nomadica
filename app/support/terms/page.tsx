// app/support/terms/page.tsx
//
// The text is Shopify's Terms of service (edited in the dashboard: Pages & policies), or the
// built-in text in lib/content/default-pages.ts until one is saved. The built-in text uses the
// company details saved in Website details.
//
// NOTE FOR LEGAL REVIEW: only facts were aligned (registration methods, payment methods,
// cancellation, contact details). The legal wording (liability, governing law and jurisdiction,
// grievance redressal under the Consumer Protection (E-Commerce) Rules, 2020) has not been
// reviewed and should be checked by a lawyer.
import PolicyContentPage from "@/components/support/PolicyContentPage";

export default function TermsPage() {
  return (
    <PolicyContentPage
      type="TERMS_OF_SERVICE"
      title="Terms and Conditions"
      intro="Please read these terms carefully before using the Nomadica website."
    />
  );
}

import { requireAdmin } from "@/lib/content/auth";
import { getFooterForAdmin } from "@/lib/shopify/menus";
import { FooterLinksEditor } from "../../../_components/FooterLinksEditor";
import { PageHeader } from "../../../_components/PageHeader";

export default async function FooterLinksPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { footer, source, error } = await getFooterForAdmin();
  return (
    <>
      <PageHeader
        title="Footer links"
        subtitle="The link columns at the bottom of every page. Links to hidden collections are left out until you show the collection again."
      />
      <FooterLinksEditor initial={footer} source={source} loadError={error} />
    </>
  );
}

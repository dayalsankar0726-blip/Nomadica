import { requireAdmin } from "@/lib/content/auth";
import { getSiteMenusForAdmin } from "@/lib/shopify/menus";
import { MenuEditor } from "../../_components/MenuEditor";
import { PageHeader } from "../../_components/PageHeader";

export default async function MenusPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { header, footer, source, error } = await getSiteMenusForAdmin();
  return (
    <>
      <PageHeader
        title="Menus"
        subtitle="The header menu and footer links on every page of the website. They're saved in Shopify, under Online Store > Navigation. Links to hidden collections are left out until you show the collection again."
      />
      <MenuEditor initial={{ header, footer }} source={source} loadError={error} />
    </>
  );
}

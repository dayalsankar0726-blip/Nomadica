import { requireAdmin } from "@/lib/content/auth";
import { getSiteSettingsForAdmin } from "@/lib/settings/server";
import { AppearanceEditor } from "../../_components/AppearanceEditor";
import { PageHeader } from "../../_components/PageHeader";

export default async function AppearancePage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { brand, announcement, texts, banners } = await getSiteSettingsForAdmin();
  return (
    <>
      <PageHeader title="Logo & banners" subtitle="Your logos, the announcement bar, and the picture and heading at the top of each page. The home page has its own editor under Home." />
      <AppearanceEditor initial={{ brand, announcement, texts, banners }} />
    </>
  );
}

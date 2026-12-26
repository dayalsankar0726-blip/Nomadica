import { requireAdmin } from "@/lib/content/auth";
import { collectionsBackend } from "@/lib/content/collections-backend";
import { getSiteSettingsForAdmin } from "@/lib/settings/server";
import { PageHeader } from "../../_components/PageHeader";
import { WebsiteDetailsEditor } from "../../_components/WebsiteDetailsEditor";

async function collectionOptions(): Promise<{ handle: string; title: string }[] | null> {
  const backend = await collectionsBackend();
  if (!backend) return null;
  try {
    return (await backend.list()).map(({ handle, title }) => ({ handle, title }));
  } catch (err) {
    console.error("Could not list collections:", err);
    return null;
  }
}

export default async function WebsiteDetailsPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  const admin = await requireAdmin();
  const [settings, collections] = await Promise.all([getSiteSettingsForAdmin(), collectionOptions()]);
  return (
    <>
      <PageHeader title="Website details" subtitle="Shop rules, payments, contact details and collection order, saved in Shopify and used on every page of the website." />
      <WebsiteDetailsEditor initial={settings} collections={collections} canEdit={admin.role === "owner"} />
    </>
  );
}

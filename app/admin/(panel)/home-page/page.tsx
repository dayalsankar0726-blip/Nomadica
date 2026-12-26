import { requireAdmin } from "@/lib/content/auth";
import { Alert } from "@mui/material";
import { createUserClient } from "@/lib/content/supabase-server";
import { demoStore, isDemo } from "@/lib/content/demo";
import { SectionList, type ListedSection } from "../../_components/SectionList";
import { PageHeader } from "../../_components/PageHeader";
import { collectionsBackend } from "@/lib/content/collections-backend";
import { listHandles, type ShopListKind } from "@/lib/content/shop-lists";
import { getSiteSettingsForAdmin } from "@/lib/settings/server";

async function loadSections() {
  if (await isDemo()) return { data: structuredClone(demoStore().sections), error: null };
  const db = await createUserClient();
  return db
    .from("sections")
    .select("id, type, position, is_active, data, updated_at")
    .eq("page", "home")
    .order("position", { ascending: true });
}

/** New Arrivals / Best Sellers with nothing selected: their home rows don't show. [] when unknown. */
async function loadEmptyLists(): Promise<ShopListKind[]> {
  try {
    const collections = await (await collectionsBackend())?.list();
    if (!collections) return [];
    return (["new", "best"] as const).filter((kind) => {
      const found = listHandles(kind).map((h) => collections.find((c) => c.handle === h)).find(Boolean);
      return !found || !found.published || found.productsCount === 0;
    });
  } catch (err) {
    console.error("Could not check the New Arrivals and Best Sellers selections:", err);
    return [];
  }
}

export default async function HomePageSections({ searchParams }: { searchParams: Promise<{ missing?: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { missing } = await searchParams;
  const [{ data, error }, settings, emptyLists] = await Promise.all([loadSections(), getSiteSettingsForAdmin(), loadEmptyLists()]);

  return (
    <>
      <PageHeader title="Home" subtitle="The sections of your website's home page, from top to bottom. Drag to change the order." />
      {missing && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          That section no longer exists (it may have been deleted). Here is the current list.
        </Alert>
      )}
      {error
        ? <Alert severity="error">Couldn&apos;t load the sections. Reload the page to try again.</Alert>
        : <SectionList initial={(data ?? []) as ListedSection[]} collectionOrder={settings.collectionOrder} emptyLists={emptyLists} />}
    </>
  );
}

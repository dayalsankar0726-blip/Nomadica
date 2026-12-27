import { Alert } from "@mui/material";
import { requireAdmin } from "@/lib/content/auth";
import { SITE_PAGES, type AdminSitePage, type SitePageKey } from "@/lib/content/default-pages";
import { getSitePagesForAdmin, sitePagesMode } from "@/lib/shopify/site-pages";
import { PageHeader } from "../../_components/PageHeader";
import { ShopifyNotConnected } from "../../_components/ShopifyNotConnected";
import { PagesList, type PageRowStatus } from "./PagesList";

function status(p: AdminSitePage | undefined): PageRowStatus {
  if (!p?.saved) return "builtin";
  return p.published ? "saved" : "hidden";
}

export default async function PagesPage({ searchParams }: { searchParams: Promise<{ missing?: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { missing } = await searchParams;
  const mode = await sitePagesMode();
  let pages: Record<SitePageKey, AdminSitePage> | null = null;
  if (mode) {
    try {
      pages = await getSitePagesForAdmin(mode);
    } catch (err) {
      console.error("Could not load pages and policies from Shopify:", err);
    }
  }
  return (
    <>
      <PageHeader
        title="Help & policy pages"
        subtitle="Sustainability, FAQ and your store policies. The About page has its own place in the side menu. Saved in Shopify; until you save one, the website shows its built-in text."
      />
      {missing && <Alert severity="warning" sx={{ mb: 2 }}>That page doesn&apos;t exist. Here is the list of pages you can edit.</Alert>}
      {!mode ? (
        <ShopifyNotConnected />
      ) : pages === null ? (
        <Alert severity="error">
          Couldn&apos;t load the pages from Shopify. Reload the page to try again. If it keeps failing, check the Shopify app has the
          read_legal_policies, write_legal_policies, read_online_store_pages and write_online_store_pages access (see Settings).
        </Alert>
      ) : (
        <PagesList
          rows={SITE_PAGES.filter((def) => def.key !== "about").map((def) => ({
            key: def.key,
            label: def.label,
            description: def.description,
            path: def.path,
            kind: def.kind,
            status: status(pages[def.key]),
          }))}
        />
      )}
    </>
  );
}

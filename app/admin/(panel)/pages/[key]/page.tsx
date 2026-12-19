import { redirect } from "next/navigation";
import { Alert } from "@mui/material";
import { requireAdmin } from "@/lib/content/auth";
import { articleHtmlToText } from "@/lib/content/articles";
import { defaultPageText, defaultPageTitle, sitePageDef, type AdminSitePage } from "@/lib/content/default-pages";
import { getSiteSettingsForAdmin } from "@/lib/settings/server";
import { policyInfo, siteInfo } from "@/lib/settings/site-settings";
import { getSitePagesForAdmin, sitePagesMode } from "@/lib/shopify/site-pages";
import { PageContentEditor } from "../../../_components/PageContentEditor";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";

// The URL carries the page's key: /admin/pages/about, /admin/pages/privacy-policy …
export default async function EditSitePage({ params }: { params: Promise<{ key: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  const admin = await requireAdmin();
  const { key } = await params;
  const def = sitePageDef(key);
  if (!def) redirect("/admin/pages?missing=1");
  const mode = await sitePagesMode();
  if (!mode) return <ShopifyNotConnected />;

  let page: AdminSitePage;
  try {
    page = (await getSitePagesForAdmin(mode))[def.key];
  } catch (err) {
    console.error("Could not load the page from Shopify:", err);
    return <Alert severity="error">Couldn&apos;t load this page from Shopify. Reload the page to try again.</Alert>;
  }

  // Not saved yet: start from the text the website shows today, with today's shop rules.
  const settings = await getSiteSettingsForAdmin();
  const ctx = { site: siteInfo(settings), policy: policyInfo(settings) };
  const builtIn = { title: defaultPageTitle(def.key, ctx), body: defaultPageText(def.key, ctx) };
  const body = page.saved ? articleHtmlToText(page.body) : builtIn.body;
  const title = page.saved && page.title ? page.title : builtIn.title;

  return (
    <PageContentEditor
      key={def.key}
      def={def}
      initial={{ title, body, published: page.saved ? page.published : true, saved: page.saved, updatedAt: page.updatedAt }}
      builtIn={builtIn}
      canEdit={def.kind === "page" || admin.role === "owner"}
      demo={mode === "demo"}
    />
  );
}

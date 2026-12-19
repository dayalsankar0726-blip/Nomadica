import { requireAdmin } from "@/lib/content/auth";
import { redirect } from "next/navigation";
import { Alert } from "@mui/material";
import { articlesBackend } from "@/lib/content/articles-backend";
import type { AdminArticle } from "@/lib/content/articles";
import { ArticleEditor } from "../../../_components/ArticleEditor";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";

// The URL carries Shopify's number for the article: /admin/articles/123456789.
export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { id } = await params;
  if (!/^\d{1,20}$/.test(id)) redirect("/admin/articles?missing=1");
  const backend = await articlesBackend();
  if (!backend) return <ShopifyNotConnected />;
  let article: AdminArticle | null;
  try {
    article = await backend.get(`gid://shopify/Article/${id}`);
  } catch (err) {
    console.error("Could not load the article from Shopify:", err);
    return <Alert severity="error">Couldn&apos;t load this article from Shopify. Reload the page to try again.</Alert>;
  }
  if (!article) redirect("/admin/articles?missing=1");
  return <ArticleEditor key={article.id} article={article} />;
}

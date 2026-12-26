import { requireAdmin } from "@/lib/content/auth";
import { articlesBackend } from "@/lib/content/articles-backend";
import { ArticleEditor } from "../../../_components/ArticleEditor";
import { ShopifyNotConnected } from "../../../_components/ShopifyNotConnected";

export default async function NewArticlePage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const backend = await articlesBackend();
  if (!backend) return <ShopifyNotConnected />;
  return <ArticleEditor article={null} />;
}

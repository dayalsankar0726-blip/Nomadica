"use client";
// Shop All, New Arrivals and Best Sellers in the dashboard: tick products, press Save, and the
// website page shows exactly those.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import { ExternalLink, Plus } from "lucide-react";
import type { PickableProduct } from "@/lib/content/pickable";
import type { ShopListSlug } from "@/lib/content/shop-lists";
import { saveShopSelection } from "../shop-list-actions";
import { ProductChecklist } from "./ProductChecklist";
import { useEditorGuard } from "./useEditorGuard";

export function ShopSelection({ slug, title, path, isShopAll, products, more, selected: initial, chosen: initiallyChosen }: {
  slug: ShopListSlug;
  title: string;
  path: string;
  isShopAll: boolean;
  products: PickableProduct[];
  more: boolean;
  selected: string[];
  /** The website already uses a saved selection. */
  chosen: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(initial);
  const [chosen, setChosen] = useState(initiallyChosen);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  // Order doesn't matter here, so ticking a product off and on again isn't a change.
  const guard = useEditorGuard([...selected].sort());
  // Drafts and hidden products can stay selected, but customers don't see them.
  const live = new Set(products.filter((p) => p.live).map((p) => p.id));
  const listed = new Set(products.map((p) => p.id));
  const shownCount = selected.filter((id) => live.has(id) || (more && !listed.has(id))).length;
  const unseen = selected.length - shownCount;
  const count = `${selected.length} product${selected.length === 1 ? "" : "s"}`;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    start(() => guard.once(async () => {
      try {
        const r = await saveShopSelection(slug, selected);
        if (!r.ok) return setNotice({ kind: "error", text: r.error });
        guard.markSaved([...selected].sort());
        setChosen(true);
        setNotice({ kind: "success", text: `Saved. The ${title} page now shows ${shownCount} product${shownCount === 1 ? "" : "s"}.${unseen ? ` ${unseen} more ${unseen === 1 ? "is" : "are"} selected but not published, so customers don’t see ${unseen === 1 ? "it" : "them"}.` : ""}` });
        router.refresh();
      } catch {
        setNotice({ kind: "error", text: "Couldn’t reach the server. Check your connection and try again." });
      }
    }));
  };

  return (
    <Box component="form" onSubmit={save} noValidate>
      {!chosen && (
        <Alert severity="info" sx={{ mb: 2.5 }}>
          {isShopAll
            ? "Nothing is chosen yet, so the website shows every product. After your first save, only selected products show, and a product that isn’t selected on any page is hidden from customers."
            : `Nothing is chosen yet, so the ${title} page is empty. Select products and press Save.`}
        </Alert>
      )}
      <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2, alignItems: { sm: "center" }, justifyContent: "space-between" }}>
          <Box>
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18 }}>All products</Typography>
            <Typography sx={{ fontSize: 14, color: "text.secondary" }}>{count} selected for {title}</Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
            <Button component={Link} href="/admin/products/new" size="small" variant="outlined" startIcon={<Plus size={16} aria-hidden="true" />}>New product</Button>
            <Button href={path} target="_blank" rel="noopener" size="small" endIcon={<ExternalLink size={15} aria-hidden="true" />}>View page</Button>
          </Stack>
        </Stack>
        {more && <Alert severity="warning" sx={{ mb: 2 }}>Only the first 500 products are listed here.</Alert>}
        <ProductChecklist products={products} selected={selected} onChange={setSelected} editFrom={slug} />
      </Paper>
      <Box sx={{ position: "sticky", bottom: 0, zIndex: 2, py: 1.5, bgcolor: "background.default" }}>
        {selected.length === 0 && chosen && <Alert severity="warning" sx={{ mb: 1.5 }}>With nothing selected, customers see an empty {title} page.</Alert>}
        {notice && <Alert severity={notice.kind} role={notice.kind === "error" ? "alert" : "status"} onClose={() => setNotice(null)} sx={{ mb: 1.5 }}>{notice.text}</Alert>}
        <Stack direction="row" spacing={1.5} sx={{ justifyContent: "flex-end", alignItems: "center" }}>
          {guard.dirty && <Typography sx={{ fontSize: 14, color: "text.secondary" }}>Changes not saved</Typography>}
          {/* Shop All can be saved unchanged the first time: that turns the choice on. */}
          <Button type="submit" variant="contained" disabled={pending || (chosen && !guard.dirty)}>{pending ? "Saving…" : "Save"}</Button>
        </Stack>
      </Box>
    </Box>
  );
}

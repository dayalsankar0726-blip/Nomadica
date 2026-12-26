"use client";
// Parts of the home page "Products" section editor:
//  - LayoutChooser: the 4 ready-made layouts (scroll, grid, bento, spotlight) as picture cards;
//  - SpotsChooser: how many products the layout holds;
//  - ProductPicker: tick products to fill every spot, put them in order, remove them.
import { useEffect, useState } from "react";
import { Alert, Box, Chip, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { LAYOUT_SPOTS, spotsProblem, type ProductLayout } from "@/lib/content/sections";
import type { PickableProduct } from "@/lib/content/pickable";
import { listPickableProducts } from "../section-actions";
import { ProductChecklist } from "./ProductChecklist";

const BROWN = "#6B4E37";

// ---------------------------------------------------------------------------
// Layouts
// ---------------------------------------------------------------------------

export const LAYOUT_INFO: Record<ProductLayout, { label: string; help: string; best: string }> = {
  scroll: { label: "Horizontal scroll", help: "One row that customers swipe through.", best: "4 to 12 products" },
  grid: { label: "Grid", help: "Even rows: 4 across on a computer, 2 on a phone.", best: "4, 8 or 12 products" },
  bento: { label: "Bento grid", help: "One large product with smaller ones around it.", best: "5, 6 or 9 products" },
  spotlight: { label: "Spotlight", help: "One big featured product beside a short list.", best: "3, 4 or 5 products" },
};

/** A small drawing of each layout: tiles inside a 120 × 68 box. */
function LayoutPicture({ layout, active }: { layout: ProductLayout; active: boolean }) {
  const fill = active ? BROWN : "#CDBBA7";
  const soft = active ? "#B89A80" : "#E2D6C8";
  const tiles: Record<ProductLayout, [number, number, number, number, string][]> = {
    scroll: [[4, 14, 26, 40, fill], [34, 14, 26, 40, fill], [64, 14, 26, 40, fill], [94, 14, 22, 40, soft]],
    grid: [[4, 4, 26, 28, fill], [34, 4, 26, 28, fill], [64, 4, 26, 28, fill], [94, 4, 22, 28, fill], [4, 36, 26, 28, fill], [34, 36, 26, 28, fill], [64, 36, 26, 28, fill], [94, 36, 22, 28, fill]],
    bento: [[4, 4, 54, 60, fill], [62, 4, 25, 28, fill], [91, 4, 25, 28, fill], [62, 36, 25, 28, fill], [91, 36, 25, 28, fill]],
    spotlight: [[4, 4, 60, 60, fill], [70, 6, 46, 14, soft], [70, 27, 46, 14, soft], [70, 48, 46, 14, soft]],
  };
  return (
    <svg viewBox="0 0 120 68" width="100%" aria-hidden="true" style={{ display: "block" }}>
      {tiles[layout].map(([x, y, w, h, c], i) => <rect key={i} x={x} y={y} width={w} height={h} rx={3} fill={c} />)}
      {layout === "scroll" && <path d="M108 60 l6 -3 l-6 -3" stroke={fill} strokeWidth="1.5" fill="none" />}
    </svg>
  );
}

export function LayoutChooser({ value, onChange }: { value: ProductLayout; onChange: (v: ProductLayout) => void }) {
  const layouts = Object.keys(LAYOUT_INFO) as ProductLayout[];
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <Typography component="legend" sx={{ fontWeight: 600, fontSize: 14, mb: 1 }}>Model</Typography>
      <Box role="radiogroup" aria-label="Model" sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
        {layouts.map((l) => {
          const active = value === l;
          return (
            <Box
              key={l}
              component="button"
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(l)}
              sx={{
                textAlign: "left", cursor: "pointer", p: 1.25, borderRadius: 2.5, font: "inherit", color: "inherit",
                border: active ? `2px solid ${BROWN}` : "1px solid #E2D6C8", bgcolor: active ? "#FAF6F1" : "#fff",
                m: active ? 0 : "1px", minHeight: 44,
                "&:focus-visible": { outline: `3px solid ${BROWN}`, outlineOffset: 2 },
              }}
            >
              <LayoutPicture layout={l} active={active} />
              <Typography sx={{ fontWeight: 700, fontSize: 14, mt: 1 }}>{LAYOUT_INFO[l].label}</Typography>
              <Typography sx={{ fontSize: 12.5, color: "text.secondary", lineHeight: 1.4 }}>{LAYOUT_INFO[l].help}</Typography>
              <Typography sx={{ fontSize: 12, color: BROWN, mt: 0.5 }}>{LAYOUT_INFO[l].best}</Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Picking products
// ---------------------------------------------------------------------------

/** How many products the chosen model holds. Every spot must be filled before it goes live. */
export function SpotsChooser({ layout, value, onChange }: { layout: ProductLayout; value: number; onChange: (n: number) => void }) {
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <Typography component="legend" sx={{ fontWeight: 600, fontSize: 14, mb: 1 }}>How many products</Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        {LAYOUT_SPOTS[layout].map((n) => (
          <Chip
            key={n}
            label={`${n} products`}
            onClick={() => onChange(n)}
            aria-pressed={value === n}
            sx={{ fontWeight: 600, bgcolor: value === n ? "#241A13" : "#F4ECE2", color: value === n ? "#fff" : "text.primary", "&:hover": { bgcolor: value === n ? "#3A2B20" : "#EADCCB" } }}
          />
        ))}
      </Box>
    </Box>
  );
}

/** The section's numbered spots, and below them every product to fill them with. */
export function ProductPicker({ ids, spots, onChange }: { ids: string[]; spots: number; onChange: (ids: string[]) => void }) {
  const [products, setProducts] = useState<PickableProduct[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listPickableProducts()
      .then((r) => {
        if (!live) return;
        if (r.ok) { setProducts(r.products); setMore(r.more); } else setError(r.error);
      })
      .catch(() => { if (live) setError("Couldn’t load the products. Reload the page to try again."); });
    return () => { live = false; };
  }, []);

  const move = (i: number, by: number) => {
    const next = [...ids];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  // Deleted, draft or hidden products leave a gap on the website, so their spots don't count as filled.
  const gaps = products ? ids.filter((id) => { const p = products.find((x) => x.id === id); return p ? !p.live : !more; }).length : 0;
  const problem = spotsProblem("product_row", { source: "picked", spots, productIds: ids })
    ?? (gaps ? `${gaps} selected product${gaps === 1 ? " is" : "s are"} hidden or deleted, so customers see ${ids.length - gaps} of ${spots}. Replace ${gaps === 1 ? "it" : "them"}.` : null);

  return (
    <Stack spacing={2.5}>
      <Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
          <Typography sx={{ fontWeight: 600, fontSize: 14 }}>Products in this section</Typography>
          <Chip size="small" label={`${ids.length} of ${spots}`} sx={{ fontWeight: 700, bgcolor: problem ? "#FDF1DC" : "#E6F4EC", color: problem ? "#8A5A00" : "#1F7A4D" }} />
        </Stack>
        <Typography role="status" sx={{ fontSize: 13, color: problem ? "#8A5A00" : "text.secondary", mb: 1.25 }}>
          {problem ?? "Every spot is filled. The first product is the large one in Bento and Spotlight."}
        </Typography>
        <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.25, gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))" }}>
          {Array.from({ length: Math.max(spots, ids.length) }, (_, i) => {
            const id = ids[i];
            if (!id) {
              return (
                <Box component="li" key={`empty-${i}`} sx={{ border: "2px dashed #D9CBBB", borderRadius: 2.5, minHeight: 196, display: "grid", placeItems: "center", color: "text.secondary", fontSize: 13, textAlign: "center", p: 1 }}>
                  <span><b>{i + 1}</b><br />Empty spot</span>
                </Box>
              );
            }
            const p = products?.find((x) => x.id === id);
            const name = p?.title ?? (products ? (more ? "Not in this list" : "Product not found") : "Loading…");
            return (
              <Box component="li" key={id} sx={{ border: "1px solid", borderColor: i >= spots ? "#B3261E" : "#EFE7DD", borderRadius: 2.5, p: 1, bgcolor: "#fff", minWidth: 0 }}>
                <Box sx={{ position: "relative", width: "100%", aspectRatio: "1", borderRadius: 2, overflow: "hidden", bgcolor: "#F3EFE9" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- thumbnails from Shopify's CDN or demo memory */}
                  {p?.imageUrl && <img src={p.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                  <Box sx={{ position: "absolute", top: 6, left: 6, minWidth: 22, height: 22, borderRadius: 999, bgcolor: "#241A13", color: "#fff", fontSize: 12, fontWeight: 700, display: "grid", placeItems: "center" }}>{i + 1}</Box>
                </Box>
                <Typography sx={{ fontWeight: 600, fontSize: 13, mt: 0.75, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={name}>{name}</Typography>
                {products && !p?.live && (p || !more) && <Typography sx={{ fontSize: 11.5, color: "#B3261E" }}>{p ? "Hidden: replace it" : "Remove it"}</Typography>}
                <Stack direction="row" sx={{ justifyContent: "space-between", mx: -0.5 }}>
                  <Tooltip title="Move earlier"><span><IconButton size="small" aria-label={`Move ${name} earlier`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowLeft size={16} /></IconButton></span></Tooltip>
                  <Tooltip title="Move later"><span><IconButton size="small" aria-label={`Move ${name} later`} disabled={i === ids.length - 1} onClick={() => move(i, 1)}><ArrowRight size={16} /></IconButton></span></Tooltip>
                  <Tooltip title="Remove"><IconButton size="small" aria-label={`Remove ${name}`} onClick={() => onChange(ids.filter((x) => x !== id))} sx={{ color: "#B3261E" }}><Trash2 size={16} /></IconButton></Tooltip>
                </Stack>
              </Box>
            );
          })}
        </Box>
      </Box>

      <Box>
        <Typography sx={{ fontWeight: 600, fontSize: 14, mb: 1 }}>All products</Typography>
        {error ? <Alert severity="error">{error}</Alert>
          : !products ? <Typography sx={{ fontSize: 14, color: "text.secondary" }}>Loading products…</Typography>
          : (
            <>
              {more && <Alert severity="warning" sx={{ mb: 1.5 }}>Only the first 500 products are listed here.</Alert>}
              <ProductChecklist products={products} selected={ids} onChange={onChange} max={spots} maxHeight={440} />
            </>
          )}
      </Box>
    </Stack>
  );
}

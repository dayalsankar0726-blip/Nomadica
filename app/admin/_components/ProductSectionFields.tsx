"use client";
// Parts of the home page "Products" section editor:
//  - LayoutChooser: the 4 ready-made layouts (scroll, grid, bento, spotlight) as picture cards;
//  - ProductPicker: search the store, add products, put them in order, remove them.
import { useEffect, useState, useTransition } from "react";
import { Alert, Box, Button, Chip, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from "lucide-react";
import { MAX_PICKED, type ProductLayout } from "@/lib/content/sections";
import { pickedProducts, searchPickableProducts, type PickableProduct } from "../section-actions";

const BROWN = "#6B4E37";
const inr = (v: string) => (v && Number.isFinite(Number(v)) ? `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : "");

// ---------------------------------------------------------------------------
// Layouts
// ---------------------------------------------------------------------------

export const LAYOUT_INFO: Record<ProductLayout, { label: string; help: string; best: string }> = {
  scroll: { label: "Horizontal scroll", help: "One row that customers swipe through.", best: "Best for 5 or more products" },
  grid: { label: "Grid", help: "Even rows: 4 across on a computer, 2 on a phone.", best: "Best for 4, 8 or 12 products" },
  bento: { label: "Bento grid", help: "One large product with smaller ones around it.", best: "Fits any number; 5 or 9 look best" },
  spotlight: { label: "Spotlight", help: "One big featured product beside a short list.", best: "Best for 3 to 5 products" },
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

export function LayoutChooser({ value, onChange, count }: { value: ProductLayout; onChange: (v: ProductLayout) => void; count: number }) {
  const layouts = Object.keys(LAYOUT_INFO) as ProductLayout[];
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <Typography component="legend" sx={{ fontWeight: 600, fontSize: 14, mb: 1 }}>Layout</Typography>
      <Box role="radiogroup" aria-label="Layout" sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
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
      {value === "spotlight" && count > 5 && (
        <Typography sx={{ fontSize: 13, color: "#8A5A00", mt: 1 }}>Spotlight shows the first 5 products only.</Typography>
      )}
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Picking products
// ---------------------------------------------------------------------------

function Thumb({ src }: { src: string | null }) {
  return (
    <Box sx={{ width: 44, height: 56, flexShrink: 0, borderRadius: 1.5, overflow: "hidden", bgcolor: "#F3EFE9" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnails from Shopify's CDN or demo memory */}
      {src && <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
    </Box>
  );
}

export function ProductPicker({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  // Names and photos of picked products, by id; null = deleted from the store.
  const [known, setKnown] = useState<Record<string, PickableProduct | null>>({});
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<PickableProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();

  // Look up the products that were picked before this page opened.
  const missing = ids.filter((id) => !(id in known));
  const missingKey = missing.join(",");
  useEffect(() => {
    if (!missingKey) return;
    let live = true;
    pickedProducts(missingKey.split(",")).then((r) => {
      if (!live) return;
      if (!r.ok) return setError(r.error);
      const ids = missingKey.split(",");
      setKnown((k) => ({ ...k, ...Object.fromEntries(ids.map((id, i) => [id, r.products[i] ?? null])) }));
    });
    return () => { live = false; };
  }, [missingKey]);

  const search = (t: string) =>
    startSearch(async () => {
      setError(null);
      const r = await searchPickableProducts(t);
      if (r.ok) setResults(r.products);
      else setError(r.error);
    });

  // Show the newest products straight away, so there is something to pick from.
  useEffect(() => { search(""); }, []);

  const add = (p: PickableProduct) => {
    if (ids.includes(p.id) || ids.length >= MAX_PICKED) return;
    setKnown((k) => ({ ...k, [p.id]: p }));
    onChange([...ids, p.id]);
  };
  const move = (i: number, by: number) => {
    const next = [...ids];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };

  return (
    <Stack spacing={2}>
      <Box>
        <Typography sx={{ fontWeight: 600, fontSize: 14 }}>
          Picked products <Box component="span" sx={{ color: "text.secondary", fontWeight: 400 }}>({ids.length} of up to {MAX_PICKED})</Box>
        </Typography>
        <Typography sx={{ fontSize: 13, color: "text.secondary", mb: 1 }}>Shown in this order. The first one is the large tile in Bento and Spotlight.</Typography>
        {ids.length === 0 ? (
          <Box sx={{ p: 2, border: "1px dashed #CDBBA7", borderRadius: 2.5, color: "text.secondary", fontSize: 14 }}>
            No products yet. Find them below and press Add.
          </Box>
        ) : (
          <Stack component="ol" spacing={1} sx={{ listStyle: "none", p: 0, m: 0 }}>
            {ids.map((id, i) => {
              const p = known[id];
              const name = p ? p.title : id in known ? "Product no longer in the store" : "Loading…";
              return (
                <Stack component="li" key={id} direction="row" spacing={1.25} sx={{ alignItems: "center", p: 1, border: "1px solid #EFE7DD", borderRadius: 2.5, bgcolor: "#fff" }}>
                  <Typography sx={{ width: 20, textAlign: "center", color: "text.secondary", fontWeight: 600, fontSize: 13 }}>{i + 1}</Typography>
                  <Thumb src={p?.imageUrl ?? null} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, fontSize: 14, overflowWrap: "anywhere" }}>{name}</Typography>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      {p?.price && <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{inr(p.price)}</Typography>}
                      {p && !p.live && <Chip size="small" label="Hidden: not on the website" sx={{ height: 20, fontSize: 11, bgcolor: "#FFF4E0", color: "#8A5A00" }} />}
                      {id in known && !p && <Chip size="small" label="Will be skipped" sx={{ height: 20, fontSize: 11, bgcolor: "#FDECEA", color: "#B3261E" }} />}
                    </Stack>
                  </Box>
                  <Tooltip title="Move up"><span><IconButton aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={18} /></IconButton></span></Tooltip>
                  <Tooltip title="Move down"><span><IconButton aria-label={`Move ${name} down`} disabled={i === ids.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></IconButton></span></Tooltip>
                  <Tooltip title="Remove"><IconButton aria-label={`Remove ${name}`} onClick={() => onChange(ids.filter((x) => x !== id))} sx={{ color: "#B3261E" }}><Trash2 size={18} /></IconButton></Tooltip>
                </Stack>
              );
            })}
          </Stack>
        )}
      </Box>

      {/* Not a <form>: this sits inside the section editor's form. Enter searches instead of saving. */}
      <Box role="search">
        <Typography component="label" htmlFor="pick-search" sx={{ display: "block", fontWeight: 600, fontSize: 14, mb: 0.75 }}>Find products to add</Typography>
        <Stack direction="row" spacing={1}>
          <TextField
            id="pick-search"
            fullWidth
            size="small"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(term); } }}
            placeholder="Type a product name"
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={16} aria-hidden="true" /></InputAdornment> } }}
          />
          <Button type="button" variant="outlined" onClick={() => search(term)} disabled={searching} sx={{ flexShrink: 0 }}>{searching ? "Searching…" : "Search"}</Button>
        </Stack>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}
      {results && (
        results.length === 0 ? (
          <Typography sx={{ fontSize: 14, color: "text.secondary" }}>No products match “{term}”.</Typography>
        ) : (
          <Stack component="ul" spacing={0.75} aria-label="Search results" sx={{ listStyle: "none", p: 0, m: 0, maxHeight: 360, overflowY: "auto" }}>
            {results.map((p) => {
              const picked = ids.includes(p.id);
              return (
                <Stack component="li" key={p.id} direction="row" spacing={1.25} sx={{ alignItems: "center", p: 0.75, borderRadius: 2, "&:hover": { bgcolor: "#FAF6F1" } }}>
                  <Thumb src={p.imageUrl} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{p.title}</Typography>
                    <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                      {inr(p.price)}{!p.live && " · hidden on the website"}
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant={picked ? "text" : "outlined"}
                    disabled={picked || ids.length >= MAX_PICKED}
                    startIcon={picked ? undefined : <Plus size={16} aria-hidden="true" />}
                    onClick={() => add(p)}
                    aria-label={picked ? `${p.title} is added` : `Add ${p.title}`}
                    sx={{ flexShrink: 0 }}
                  >
                    {picked ? "Added" : "Add"}
                  </Button>
                </Stack>
              );
            })}
          </Stack>
        )
      )}
    </Stack>
  );
}

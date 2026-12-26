"use client";
// Every product in the store with a tick box: used to choose what Shop All, New Arrivals, Best
// Sellers and the Home product sections show.
import { useId, useState } from "react";
import Link from "next/link";
import { Alert, Box, Button, Checkbox, Chip, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import { Package, Pencil, Search } from "lucide-react";
import type { PickableProduct } from "@/lib/content/pickable";
import type { ShopListSlug } from "@/lib/content/shop-lists";

const DARK = "#241A13";
const FILTERS = ["All", "Selected", "Not selected"] as const;
type Filter = (typeof FILTERS)[number];

export function ProductPhoto({ src, size = 48 }: { src: string | null; size?: number }) {
  return (
    <Box sx={{ width: size, height: size, flexShrink: 0, borderRadius: "10px", overflow: "hidden", bgcolor: "#F4ECE2", border: "1px solid #EFE7DD", display: "grid", placeItems: "center", color: "#6B4E37" }}>
      {src
        ? // eslint-disable-next-line @next/next/no-img-element -- thumbnails from Shopify's CDN or demo memory
          <img src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : <Package size={18} aria-hidden="true" />}
    </Box>
  );
}

export function ProductChecklist({ products, selected, onChange, max, maxHeight, editFrom }: {
  products: PickableProduct[];
  selected: string[];
  onChange: (ids: string[]) => void;
  /** No more can be ticked once this many are. */
  max?: number;
  /** Makes the list scroll inside its own box. */
  maxHeight?: number;
  /** Shows an Edit button on each product; its page then leads back to this Shop page. */
  editFrom?: ShopListSlug;
}) {
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const prefix = useId();
  const picked = new Set(selected);
  const full = max !== undefined && selected.length >= max;
  const q = term.trim().toLowerCase();
  const found = products.filter((p) => !q || p.title.toLowerCase().includes(q));
  const counts: Record<Filter, number> = { All: found.length, Selected: found.filter((p) => picked.has(p.id)).length, "Not selected": found.filter((p) => !picked.has(p.id)).length };
  const rows = filter === "All" ? found : found.filter((p) => picked.has(p.id) === (filter === "Selected"));
  const addable = rows.filter((p) => p.live && !picked.has(p.id));
  const removable = rows.filter((p) => picked.has(p.id));

  return (
    <Box>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ mb: 1.5, alignItems: { md: "center" } }}>
        <TextField
          size="small"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          // Inside an editor's form: Enter must not save the page.
          onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
          placeholder="Search by product name"
          sx={{ flex: 1, minWidth: { md: 220 } }}
          slotProps={{
            htmlInput: { "aria-label": "Search products" },
            input: { startAdornment: <InputAdornment position="start"><Search size={16} aria-hidden="true" /></InputAdornment> },
          }}
        />
        <Box role="group" aria-label="Filter products" sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {FILTERS.map((f) => (
            <Chip
              key={f}
              label={`${f} · ${counts[f]}`}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              sx={{ fontWeight: 600, bgcolor: filter === f ? DARK : "#F4ECE2", color: filter === f ? "#fff" : "text.primary", "&:hover": { bgcolor: filter === f ? "#3A2B20" : "#EADCCB" } }}
            />
          ))}
        </Box>
      </Stack>
      {max === undefined && (
        <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
          <Button size="small" type="button" disabled={addable.length === 0} onClick={() => onChange([...selected, ...addable.map((p) => p.id)])}>Select all{q ? " found" : ""}</Button>
          <Button size="small" type="button" color="error" disabled={removable.length === 0} onClick={() => { const gone = new Set(removable.map((p) => p.id)); onChange(selected.filter((id) => !gone.has(id))); }}>Clear all{q ? " found" : ""}</Button>
        </Stack>
      )}
      {products.length === 0 ? (
        <Alert severity="info">There are no products yet. Add them in Products first.</Alert>
      ) : rows.length === 0 ? (
        <Alert severity="info">{q ? `No product here matches “${term.trim()}”.` : filter === "Selected" ? "Nothing is selected yet." : "Every product is selected."}</Alert>
      ) : (
        <Box component="ul" aria-label="Products" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))", xl: "repeat(3, minmax(0,1fr))" }, ...(maxHeight ? { maxHeight, overflowY: "auto", pr: 0.5 } : {}) }}>
          {rows.map((p) => {
            const on = picked.has(p.id);
            // A draft or hidden product can be taken out, but not added: customers couldn't see it.
            const locked = !on && (!p.live || full);
            const number = p.id.split("/").pop();
            const id = `${prefix}-${number}`;
            return (
              <Box
                component="li"
                key={p.id}
                sx={{ display: "flex", alignItems: "center", border: "1px solid", borderColor: on ? "#6B4E37" : "#EFE7DD", bgcolor: on ? "#FAF6F1" : "#fff", borderRadius: "14px", "&:hover": { bgcolor: locked ? undefined : "#FBF7F2" } }}
              >
                <Box component="label" htmlFor={id} sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 1, p: 1, opacity: locked ? 0.6 : 1, cursor: locked ? "not-allowed" : "pointer" }}>
                  <Checkbox id={id} checked={on} disabled={locked} onChange={() => onChange(on ? selected.filter((x) => x !== p.id) : [...selected, p.id])} sx={{ p: 0.75 }} />
                  <ProductPhoto src={p.imageUrl} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, fontSize: 14, overflowWrap: "anywhere" }}>{p.title}</Typography>
                    <Typography sx={{ fontSize: 12.5, color: p.soldOut || !p.live ? "#8A5A00" : "text.secondary" }}>
                      {p.live ? p.stock : "Draft or hidden: publish it in Products first"}
                    </Typography>
                  </Box>
                </Box>
                {editFrom && (
                  <Button component={Link} href={`/admin/products/${number}?from=${editFrom}`} size="small" variant="outlined" startIcon={<Pencil size={14} aria-hidden="true" />} aria-label={`Edit ${p.title}`} sx={{ flexShrink: 0, mr: 1, bgcolor: "#fff" }}>
                    Edit
                  </Button>
                )}
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}

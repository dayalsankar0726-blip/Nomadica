"use client";
// The Products page: a search bar, status filters and a table of products with a ⋯ menu per row.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert, Box, Button, Chip, IconButton, InputAdornment, Paper, Snackbar, Stack, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import { ExternalLink, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { AdminProductSummary } from "@/lib/content/products";
import { deleteProduct, setProductPublished } from "../actions";
import { DeleteDialog } from "./DeleteDialog";
import { ShowSwitch } from "./fields";

const BROWN = "#6B4E37";
const DARK = "#241A13";
const numericId = (gid: string) => gid.split("/").pop() ?? "";
const rupees = (v: string) => `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const created = (iso: string) =>
  !iso || Number.isNaN(Date.parse(iso))
    ? "—"
    : new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

type Shown = "Published" | "Hidden" | "Draft" | "Archived";
/** What customers see: an active product is either on the website or hidden from it. */
const shownAs = (p: AdminProductSummary): Shown =>
  p.status === "DRAFT" ? "Draft" : p.status === "ARCHIVED" ? "Archived" : p.published ? "Published" : "Hidden";
const STATUS_STYLE: Record<Shown, { bg: string; fg: string }> = {
  Published: { bg: "#E6F4EC", fg: "#1F7A4D" },
  Hidden: { bg: "#FBE9E7", fg: "#B42318" },
  Draft: { bg: "#F1EFEC", fg: "#3F3530" },
  Archived: { bg: "#F4ECE2", fg: BROWN },
};
const FILTERS = ["All", "Published", "Hidden", "Draft", "Archived"] as const;
type Filter = (typeof FILTERS)[number];

/** The pages a product shows on, or a clear note when customers can't see it anywhere. */
function ShownOn({ pages }: { pages: string[] }) {
  if (pages.length === 0) return <Typography component="span" sx={{ fontSize: 13, fontWeight: 600, color: "#8A5A00" }}>Not selected on any page</Typography>;
  const [a, b, ...rest] = pages;
  return <Typography component="span" title={pages.join(", ")} sx={{ fontSize: 13, color: "text.secondary" }}>{[a, b].filter(Boolean).join(", ")}{rest.length > 0 ? ` +${rest.length}` : ""}</Typography>;
}

export function ProductList({ items, term, placements }: {
  items: AdminProductSummary[];
  term: string;
  /** Page names by product id; null when unknown. */
  placements: Record<string, string[]> | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(term);
  const [filter, setFilter] = useState<Filter>("All");
  const [removing, setRemoving] = useState<AdminProductSummary | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [, startTransition] = useTransition();

  const counts = Object.fromEntries(FILTERS.map((f) => [f, f === "All" ? items.length : items.filter((p) => shownAs(p) === f).length])) as Record<Filter, number>;
  const rows = filter === "All" ? items : items.filter((p) => shownAs(p) === filter);

  function search(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/admin/products?q=${encodeURIComponent(q)}` : "/admin/products");
  }

  function toggle(p: AdminProductSummary) {
    setBusyId(p.id);
    startTransition(async () => {
      const r = await setProductPublished(p.id, !p.published);
      setBusyId(null);
      if (r.ok) {
        setToast({ kind: "success", text: p.published ? `${p.title} is hidden from the website.` : `${p.title} is on the website.` });
        router.refresh();
      } else setToast({ kind: "error", text: r.error });
    });
  }

  return (
    <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      {/* Title row */}
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ alignItems: { md: "center" }, mb: 2 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flex: 1 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: "#C9A27E", boxShadow: "0 0 0 4px #F4ECE2" }} />
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18 }}>All products</Typography>
          <Typography sx={{ color: "text.secondary", fontSize: 14 }}>({items.length}{items.length >= 100 ? "+" : ""})</Typography>
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Box component="form" role="search" onSubmit={search} sx={{ display: "flex" }}>
            <TextField
              size="small"
              placeholder="Search by product name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              sx={{ minWidth: { sm: 260 }, flex: 1 }}
              slotProps={{
                htmlInput: { "aria-label": "Search products" },
                input: { startAdornment: <InputAdornment position="start"><Search size={16} aria-hidden="true" /></InputAdornment> },
              }}
            />
          </Box>
          <Button component={Link} href="/admin/products/new" variant="contained" startIcon={<Plus size={18} aria-hidden="true" />} sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" }, whiteSpace: "nowrap" }}>
            New product
          </Button>
        </Stack>
      </Stack>

      {/* Status filters */}
      <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap", gap: 1, "& > *": { m: "0 !important" } }} role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <Chip
            key={f}
            label={`${f} · ${counts[f]}`}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            sx={{
              fontWeight: 600,
              bgcolor: filter === f ? DARK : "#F4ECE2",
              color: filter === f ? "#fff" : "text.primary",
              "&:hover": { bgcolor: filter === f ? "#3A2B20" : "#EADCCB" },
            }}
          />
        ))}
      </Stack>

      {items.length === 0 ? (
        <Alert severity="info">{term ? `No product matches “${term}”.` : "There are no products in Shopify yet. Click New product to add the first one."}</Alert>
      ) : rows.length === 0 ? (
        <Alert severity="info">No {filter.toLowerCase()} products{term ? ` match “${term}”` : ""}.</Alert>
      ) : (
        <TableContainer sx={{ position: "relative" }}>
          <Table sx={{ "& th": { color: "text.primary", fontWeight: 600, fontSize: 14, borderColor: "#EFE7DD", whiteSpace: "nowrap" }, "& td": { borderColor: "#F4EEE6", fontSize: 14 }, "& th, & td": { px: { xs: 1, sm: 2 } } }}>
            <TableHead>
              <TableRow>
                <TableCell>Product name</TableCell>
                <TableCell sx={{ display: { xs: "none", lg: "table-cell" } }}>Category</TableCell>
                {placements && <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>Shown on</TableCell>}
                <TableCell sx={{ display: { xs: "none", xl: "table-cell" } }}>ID</TableCell>
                <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }}>Price</TableCell>
                <TableCell sx={{ display: { xs: "none", xl: "table-cell" } }}>Created at</TableCell>
                <TableCell sx={{ display: { xs: "none", xl: "table-cell" } }}>Status</TableCell>
                <TableCell><Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>On website</Box><Box component="span" sx={{ display: { sm: "none" } }}>Show</Box></TableCell>
                <TableCell align="right"><Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>Actions</Box><Box component="span" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", display: { sm: "none" } }}>Actions</Box></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((p) => {
                const s = shownAs(p);
                const href = `/admin/products/${numericId(p.id)}`;
                return (
                  <TableRow key={p.id} hover sx={{ "&:last-of-type td": { borderBottom: 0 }, opacity: busyId === p.id ? 0.5 : 1 }}>
                    <TableCell sx={{ py: 1.5 }}>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Box sx={{ width: 52, height: 52, flexShrink: 0, display: { xs: "none", sm: "grid" }, borderRadius: "10px", overflow: "hidden", bgcolor: "#F4ECE2", border: "1px solid #EFE7DD", placeItems: "center", color: BROWN }}>
                          {p.imageUrl
                            ? // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            : <Package size={20} aria-hidden="true" />}
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Box component={Link} href={href} sx={{ fontWeight: 600, fontSize: 15, color: "text.primary", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
                            {p.title}
                          </Box>
                          <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                            <Box component="span" sx={{ display: { sm: "none" }, fontWeight: 700, color: "text.primary" }}>{rupees(p.minPrice)} · </Box>
                            ({p.totalInventory} in stock · {p.variantsCount} variant{p.variantsCount === 1 ? "" : "s"})
                          </Typography>
                          {placements && s === "Published" && <Box sx={{ display: { md: "none" } }}><ShownOn pages={placements[p.id] ?? []} /></Box>}
                          <Chip label={s} size="small" sx={{ display: { xs: "inline-flex", xl: "none" }, mt: 0.5, height: 22, fontSize: 11, fontWeight: 600, bgcolor: STATUS_STYLE[s].bg, color: STATUS_STYLE[s].fg }} />
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ display: { xs: "none", lg: "table-cell" }, color: "text.secondary", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {p.productType || "—"}
                    </TableCell>
                    {placements && <TableCell sx={{ display: { xs: "none", md: "table-cell" }, maxWidth: 200 }}>{s === "Published" ? <ShownOn pages={placements[p.id] ?? []} /> : <Box component="span" sx={{ color: "text.secondary" }}>—</Box>}</TableCell>}
                    <TableCell sx={{ display: { xs: "none", xl: "table-cell" }, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>{numericId(p.id)}</TableCell>
                    <TableCell sx={{ display: { xs: "none", sm: "table-cell" }, fontWeight: 700, whiteSpace: "nowrap" }}>
                      {p.minPrice === p.maxPrice ? rupees(p.minPrice) : `${rupees(p.minPrice)} – ${rupees(p.maxPrice)}`}
                    </TableCell>
                    <TableCell sx={{ display: { xs: "none", xl: "table-cell" }, color: "text.secondary", whiteSpace: "nowrap" }}>{created(p.createdAt)}</TableCell>
                    <TableCell sx={{ display: { xs: "none", xl: "table-cell" } }}>
                      <Chip label={s} size="small" sx={{ fontWeight: 600, fontSize: 12, bgcolor: STATUS_STYLE[s].bg, color: STATUS_STYLE[s].fg, minWidth: 84 }} />
                    </TableCell>
                    <TableCell>
                      <Tooltip title={p.status === "ACTIVE" ? "" : `This product is ${s.toLowerCase()}: set Status to Active in the product to sell it.`}>
                        <span><ShowSwitch checked={p.published} disabled={busyId === p.id} onChange={() => toggle(p)} name={p.title} /></span>
                      </Tooltip>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                      <Tooltip title="View on website">
                        <span>
                          <IconButton size="small" component="a" href={`/products/${encodeURIComponent(p.handle)}`} target="_blank" rel="noreferrer" disabled={s !== "Published" || placements?.[p.id]?.length === 0} aria-label={`View ${p.title} on the website`} sx={{ display: { xs: "none", sm: "inline-flex" } }}>
                            <ExternalLink size={17} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Edit">
                        <IconButton size="small" component={Link} href={href} aria-label={`Edit ${p.title}`}><Pencil size={17} /></IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" color="error" disabled={busyId === p.id} onClick={() => setRemoving(p)} aria-label={`Delete ${p.title}`}><Trash2 size={17} /></IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {items.length >= 100 && <Typography color="text.secondary" sx={{ fontSize: 13, mt: 2 }}>Showing the 100 most recently changed products. Search to find others.</Typography>}

      {removing && (
        <DeleteDialog
          name={removing.title}
          what="product"
          detail="This deletes the product from Shopify, with its sizes and stock, and can’t be undone. To stop selling it for now, switch it to Hidden instead."
          onClose={() => setRemoving(null)}
          onDelete={(typed) => deleteProduct(removing.id, typed)}
          onDeleted={() => {
            setToast({ kind: "success", text: `${removing.title} was deleted.` });
            setRemoving(null);
            router.refresh();
          }}
        />
      )}

      <Snackbar open={!!toast} autoHideDuration={5000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? <Alert severity={toast.kind} onClose={() => setToast(null)} variant="filled">{toast.text}</Alert> : undefined}
      </Snackbar>
    </Paper>
  );
}

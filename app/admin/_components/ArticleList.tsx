"use client";
// The Articles page: Journal posts from Shopify's blog, with a search, status filters and a
// table. Each row has a show/hide switch, an edit button and a delete button.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert, Box, Button, Chip, IconButton, InputAdornment, Paper, Snackbar, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import { ExternalLink, Newspaper, Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { AdminArticleSummary } from "@/lib/content/articles";
import { deleteArticle, setArticlePublished } from "../actions";
import { DeleteDialog } from "./DeleteDialog";
import { ShowSwitch } from "./fields";

const BROWN = "#6B4E37";
const DARK = "#241A13";
const numericId = (gid: string) => gid.split("/").pop() ?? "";
const day = (iso: string | null) =>
  !iso || Number.isNaN(Date.parse(iso))
    ? "—"
    : new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

const FILTERS = ["All", "Published", "Draft"] as const;
type Filter = (typeof FILTERS)[number];
const hidden = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;

export function ArticleList({ items }: { items: AdminArticleSummary[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<AdminArticleSummary | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [, startTransition] = useTransition();

  const term = query.trim().toLowerCase();
  const matching = term
    ? items.filter((a) => a.title.toLowerCase().includes(term) || a.author.toLowerCase().includes(term) || a.tags.some((t) => t.toLowerCase().includes(term)))
    : items;
  const counts: Record<Filter, number> = {
    All: matching.length,
    Published: matching.filter((a) => a.published).length,
    Draft: matching.filter((a) => !a.published).length,
  };
  const rows = filter === "All" ? matching : matching.filter((a) => a.published === (filter === "Published"));

  function toggle(a: AdminArticleSummary) {
    setBusyId(a.id);
    startTransition(async () => {
      const r = await setArticlePublished(a.id, !a.published);
      setBusyId(null);
      if (r.ok) {
        setToast({ kind: "success", text: a.published ? `“${a.title}” is hidden from the Journal.` : `“${a.title}” is on the Journal page.` });
        router.refresh();
      } else setToast({ kind: "error", text: r.error });
    });
  }

  return (
    <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ alignItems: { md: "center" }, mb: 2 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flex: 1 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: "#C9A27E", boxShadow: "0 0 0 4px #F4ECE2" }} />
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18 }}>All articles</Typography>
          <Typography sx={{ color: "text.secondary", fontSize: 14 }}>({items.length})</Typography>
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <TextField
            size="small"
            placeholder="Search title, author or topic"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            sx={{ minWidth: { sm: 260 }, flex: 1 }}
            slotProps={{
              htmlInput: { "aria-label": "Search articles" },
              input: { startAdornment: <InputAdornment position="start"><Search size={16} aria-hidden="true" /></InputAdornment> },
            }}
          />
          <Button component={Link} href="/admin/articles/new" variant="contained" startIcon={<Plus size={18} aria-hidden="true" />} sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" }, whiteSpace: "nowrap" }}>
            New article
          </Button>
        </Stack>
      </Stack>

      <Stack direction="row" sx={{ mb: 2, flexWrap: "wrap", gap: 1 }} role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <Chip
            key={f}
            label={`${f} · ${counts[f]}`}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            sx={{ fontWeight: 600, bgcolor: filter === f ? DARK : "#F4ECE2", color: filter === f ? "#fff" : "text.primary", "&:hover": { bgcolor: filter === f ? "#3A2B20" : "#EADCCB" } }}
          />
        ))}
      </Stack>

      {items.length === 0 ? (
        <Alert severity="info">No articles yet. Click <b>New article</b> to write the first one for the Journal page.</Alert>
      ) : rows.length === 0 ? (
        <Alert severity="info">No {filter === "All" ? "" : `${filter.toLowerCase()} `}articles{term ? ` match “${query.trim()}”` : ""}.</Alert>
      ) : (
        <TableContainer sx={{ position: "relative" }}>
          <Table sx={{ "& th": { color: "text.primary", fontWeight: 600, fontSize: 14, borderColor: "#EFE7DD", whiteSpace: "nowrap" }, "& td": { borderColor: "#F4EEE6", fontSize: 14 }, "& th, & td": { px: { xs: 1, sm: 2 } } }}>
            <TableHead>
              <TableRow>
                <TableCell>Article</TableCell>
                <TableCell sx={{ display: { xs: "none", lg: "table-cell" } }}>Topics</TableCell>
                <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>Published</TableCell>
                <TableCell><Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>On website</Box><Box component="span" sx={{ display: { sm: "none" } }}>Show</Box></TableCell>
                <TableCell align="right"><Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>Actions</Box><Box component="span" sx={{ ...hidden, display: { sm: "none" } }}>Actions</Box></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((a) => {
                const href = `/admin/articles/${numericId(a.id)}`;
                return (
                  <TableRow key={a.id} hover sx={{ "&:last-of-type td": { borderBottom: 0 }, opacity: busyId === a.id ? 0.5 : 1 }}>
                    <TableCell sx={{ py: 1.5 }}>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Box sx={{ width: 64, height: 48, flexShrink: 0, display: { xs: "none", sm: "grid" }, borderRadius: "10px", overflow: "hidden", bgcolor: "#F4ECE2", border: "1px solid #EFE7DD", placeItems: "center", color: BROWN }}>
                          {a.imageUrl
                            ? // eslint-disable-next-line @next/next/no-img-element
                              <img src={a.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            : <Newspaper size={20} aria-hidden="true" />}
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Box component={Link} href={href} sx={{ fontWeight: 600, fontSize: 15, color: "text.primary", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
                            {a.title}
                          </Box>
                          <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                            {a.author ? `By ${a.author}` : "No author"}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ display: { xs: "none", lg: "table-cell" }, maxWidth: 220 }}>
                      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5 }}>
                        {a.tags.length ? a.tags.slice(0, 3).map((t) => <Chip key={t} label={t} size="small" sx={{ bgcolor: "#F4ECE2", fontSize: 12 }} />) : <Typography sx={{ color: "text.secondary", fontSize: 14 }}>—</Typography>}
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ display: { xs: "none", md: "table-cell" }, color: "text.secondary", whiteSpace: "nowrap" }}>
                      {a.published ? day(a.publishedAt) : "Draft"}
                    </TableCell>
                    <TableCell>
                      <ShowSwitch checked={a.published} disabled={busyId === a.id} onChange={() => toggle(a)} name={`“${a.title}”`} />
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                      <Tooltip title="View on website">
                        <span>
                          <IconButton size="small" component="a" href={`/journal/${encodeURIComponent(a.handle)}`} target="_blank" rel="noreferrer" disabled={!a.published} aria-label={`View “${a.title}” on the website`} sx={{ display: { xs: "none", sm: "inline-flex" } }}>
                            <ExternalLink size={17} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Edit">
                        <IconButton size="small" component={Link} href={href} aria-label={`Edit “${a.title}”`}><Pencil size={17} /></IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" color="error" onClick={() => setRemoving(a)} aria-label={`Delete “${a.title}”`}><Trash2 size={17} /></IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {removing && (
        <DeleteDialog
          name={removing.title}
          what="article"
          detail="This deletes the article from Shopify and the Journal page, and can’t be undone. To take it off the website for now, switch it off instead."
          onClose={() => setRemoving(null)}
          onDelete={(typed) => deleteArticle(removing.id, typed)}
          onDeleted={() => {
            setToast({ kind: "success", text: `“${removing.title}” was deleted.` });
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

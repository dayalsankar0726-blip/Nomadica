"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert, Box, Button, InputAdornment, Snackbar, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import { ImageIcon, Plus, Search } from "lucide-react";
import type { AdminCollectionSummary } from "@/lib/content/collections";
import { deleteCollection, setCollectionPublished } from "../actions";
import { DeleteDialog } from "./DeleteDialog";
import { ShowSwitch } from "./fields";
import { ActionsHeader, DARK, ListCard, RowActions, ShownHeader, TABLE_SX, Thumb, from } from "./ListTable";

const numericId = (gid: string) => gid.split("/").pop() ?? "";
const day = (iso: string) =>
  !iso || Number.isNaN(Date.parse(iso))
    ? "—"
    : new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export function CollectionList({ items }: { items: AdminCollectionSummary[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<AdminCollectionSummary | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [, startTransition] = useTransition();

  const shown = items.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()));

  function toggle(c: AdminCollectionSummary) {
    setBusyId(c.id);
    startTransition(async () => {
      const r = await setCollectionPublished(c.id, !c.published);
      setBusyId(null);
      if (r.ok) {
        setToast({ kind: "success", text: c.published ? `${c.title} is hidden from the website.` : `${c.title} is on the website.` });
        router.refresh();
      } else setToast({ kind: "error", text: r.error });
    });
  }

  return (
    <ListCard
      title="All collections"
      count={items.length}
      tools={
        <>
          <TextField
            size="small"
            placeholder="Search collections"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            sx={{ minWidth: { sm: 260 } }}
            slotProps={{
              htmlInput: { "aria-label": "Search collections" },
              input: { startAdornment: <InputAdornment position="start"><Search size={16} aria-hidden="true" /></InputAdornment> },
            }}
          />
          <Button component={Link} href="/admin/collections/new" variant="contained" startIcon={<Plus size={18} aria-hidden="true" />} sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" }, whiteSpace: "nowrap" }}>
            New collection
          </Button>
        </>
      }
    >
      {items.length === 0 ? (
        <Alert severity="info">There are no collections in Shopify yet. Click New collection to add the first one.</Alert>
      ) : shown.length === 0 ? (
        <Alert severity="info">No collection matches “{query.trim()}”.</Alert>
      ) : (
        <TableContainer sx={{ position: "relative" }}>
          <Table sx={TABLE_SX}>
            <TableHead>
              <TableRow>
                <TableCell>Collection</TableCell>
                <TableCell sx={from("md")}>Products</TableCell>
                <TableCell sx={from("lg")}>How products are chosen</TableCell>
                <TableCell sx={from("xl")}>Last changed</TableCell>
                <TableCell><ShownHeader /></TableCell>
                <TableCell align="right"><ActionsHeader /></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((c) => {
                const href = `/admin/collections/${numericId(c.id)}`;
                return (
                  <TableRow key={c.id} hover sx={{ opacity: busyId === c.id ? 0.5 : 1 }}>
                    <TableCell sx={{ py: 1.5 }}>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Thumb src={c.imageUrl} icon={ImageIcon} />
                        <Box sx={{ minWidth: 0 }}>
                          <Box component={Link} href={href} sx={{ fontWeight: 600, fontSize: 15, color: "text.primary", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
                            {c.title}
                          </Box>
                          <Typography sx={{ fontSize: 12, color: "text.secondary", display: { md: "none" } }}>
                            {c.productsCount} product{c.productsCount === 1 ? "" : "s"}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ ...from("md"), fontVariantNumeric: "tabular-nums" }}>{c.productsCount}</TableCell>
                    <TableCell sx={{ ...from("lg"), color: "text.secondary" }}>{c.kind === "smart" ? "Automatic (by tag)" : "Chosen by hand"}</TableCell>
                    <TableCell sx={{ ...from("xl"), color: "text.secondary", whiteSpace: "nowrap" }}>{day(c.updatedAt)}</TableCell>
                    <TableCell><ShowSwitch checked={c.published} disabled={busyId === c.id} onChange={() => toggle(c)} name={c.title} /></TableCell>
                    <TableCell align="right">
                      <RowActions
                        name={c.title}
                        viewHref={`/collections/${encodeURIComponent(c.handle)}`}
                        viewDisabled={!c.published}
                        editHref={href}
                        onDelete={() => setRemoving(c)}
                        busy={busyId === c.id}
                      />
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
          what="collection"
          detail="This deletes the collection from Shopify and can’t be undone. The products in it stay in the store. To take it off the website for now, switch it to Hidden instead."
          onClose={() => setRemoving(null)}
          onDelete={(typed) => deleteCollection(removing.id, typed)}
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
    </ListCard>
  );
}

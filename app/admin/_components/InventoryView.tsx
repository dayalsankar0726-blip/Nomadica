"use client";
// The Inventory page: what the website does with sold-out products, and a table of every
// product with its stock. "Update stock" opens the numbers size by size.
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, InputAdornment,
  Paper, Radio, RadioGroup, Snackbar, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import { Package, Search } from "lucide-react";
import { LOW_STOCK, stockLocked, stockState, type InventoryItem, type StockRow, type StockState } from "@/lib/content/inventory";
import type { SiteSettings } from "@/lib/settings/site-settings";
import { loadStock, saveSoldOutDisplay, saveStock } from "../inventory-actions";
import { ActionsHeader, DARK, ListCard, TABLE_SX, Thumb, from } from "./ListTable";

type SoldOut = SiteSettings["stock"]["soldOut"];
type Toast = { kind: "success" | "error"; text: string };

const STATE: Record<StockState, { label: string; bg: string; fg: string }> = {
  out: { label: "Out of stock", bg: "#FBE9E7", fg: "#B42318" },
  some: { label: "Some sizes out", bg: "#FDF1DC", fg: "#8A5A00" },
  low: { label: "Running low", bg: "#FDF1DC", fg: "#8A5A00" },
  in: { label: "In stock", bg: "#E6F4EC", fg: "#1F7A4D" },
  always: { label: "Always available", bg: "#F1EFEC", fg: "#3F3530" },
};

type Filter = "all" | StockState;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "out", label: STATE.out.label },
  { key: "some", label: STATE.some.label },
  { key: "low", label: STATE.low.label },
  { key: "in", label: STATE.in.label },
  { key: "always", label: STATE.always.label },
];

/** What a shopper sees right now. */
function onWebsite(i: InventoryItem, state: StockState, soldOut: SoldOut): string {
  if (i.status === "DRAFT") return "Not shown (draft)";
  if (!i.published) return "Hidden";
  if (state !== "out") return "Shown";
  return soldOut === "hide" ? "Hidden until back in stock" : "Shown as Sold out";
}

export function InventoryView({ items, more, soldOut }: { items: InventoryItem[]; more: boolean; soldOut: SoldOut }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const q = query.trim().toLowerCase();
  const found = items.filter((i) => !q || i.title.toLowerCase().includes(q)).map((i) => ({ i, state: stockState(i) }));
  const count = (f: Filter) => (f === "all" ? found.length : found.filter((r) => r.state === f).length);
  const rows = filter === "all" ? found : found.filter((r) => r.state === filter);

  return (
    <Stack spacing={2.5}>
      <SoldOutChoice value={soldOut} onSaved={(t) => { setToast(t); if (t.kind === "success") router.refresh(); }} />

      <ListCard
        title="Stock"
        count={items.length}
        tools={
          <TextField
            size="small"
            placeholder="Search by product name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            sx={{ minWidth: { sm: 260 } }}
            slotProps={{
              htmlInput: { "aria-label": "Search inventory" },
              input: { startAdornment: <InputAdornment position="start"><Search size={16} aria-hidden="true" /></InputAdornment> },
            }}
          />
        }
      >
        <Stack direction="row" sx={{ mb: 2, flexWrap: "wrap", gap: 1 }} role="group" aria-label="Filter by stock">
          {FILTERS.map((f) => (
            <Chip
              key={f.key}
              label={`${f.label} · ${count(f.key)}`}
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              sx={{
                fontWeight: 600,
                bgcolor: filter === f.key ? DARK : "#F4ECE2",
                color: filter === f.key ? "#fff" : "text.primary",
                "&:hover": { bgcolor: filter === f.key ? "#3A2B20" : "#EADCCB" },
              }}
            />
          ))}
        </Stack>

        {items.length === 0 ? (
          <Alert severity="info">There are no products in Shopify yet. Add one in Shop All first.</Alert>
        ) : rows.length === 0 ? (
          <Alert severity="info">{q ? `No product here matches “${query.trim()}”.` : "No products here right now."}</Alert>
        ) : (
          <TableContainer sx={{ position: "relative" }}>
            <Table sx={TABLE_SX}>
              <TableHead>
                <TableRow>
                  <TableCell>Product</TableCell>
                  <TableCell sx={from("sm")}>In stock</TableCell>
                  <TableCell sx={from("md")}>Status</TableCell>
                  <TableCell sx={from("lg")}>On website</TableCell>
                  <TableCell align="right"><ActionsHeader /></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map(({ i, state }) => {
                  const chip = <Chip label={STATE[state].label} size="small" sx={{ fontWeight: 600, fontSize: 12, bgcolor: STATE[state].bg, color: STATE[state].fg }} />;
                  const units = i.tracked ? i.total.toLocaleString("en-IN") : "—";
                  return (
                    <TableRow key={i.id} hover>
                      <TableCell sx={{ py: 1.5 }}>
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                          <Box sx={state === "out" ? { opacity: 0.5, filter: "grayscale(0.6)" } : undefined}><Thumb src={i.imageUrl} icon={Package} /></Box>
                          <Box sx={{ minWidth: 0 }}>
                            <Box component={Link} href={`/admin/products/${i.id.split("/").pop()}`} sx={{ fontWeight: 600, fontSize: 15, color: "text.primary", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
                              {i.title}
                            </Box>
                            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                              <Box component="span" sx={{ display: { sm: "none" } }}>{i.tracked ? `${units} in stock · ` : ""}</Box>
                              {i.variantsCount} variant{i.variantsCount === 1 ? "" : "s"}
                            </Typography>
                            <Box sx={{ display: { md: "none" }, mt: 0.5 }}>{chip}</Box>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ ...from("sm"), fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{units}</TableCell>
                      <TableCell sx={from("md")}>{chip}</TableCell>
                      <TableCell sx={{ ...from("lg"), color: "text.secondary" }}>{onWebsite(i, state, soldOut)}</TableCell>
                      <TableCell align="right">
                        <Button size="small" variant="outlined" onClick={() => setEditing(i)} aria-label={`Update stock of ${i.title}`} sx={{ whiteSpace: "nowrap" }}>
                          Update<Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>&nbsp;stock</Box>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        <Typography color="text.secondary" sx={{ fontSize: 13, mt: 2 }}>
          {more && "Showing the first 500 products. "}Running low means {LOW_STOCK} or fewer left in total. Always available means Shopify keeps selling it at zero, like made-to-order products.
        </Typography>
      </ListCard>

      {editing && (
        <StockDialog
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setToast({ kind: "success", text: `Stock saved for ${editing.title}.` });
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      <Snackbar open={!!toast} autoHideDuration={5000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? <Alert severity={toast.kind} onClose={() => setToast(null)} variant="filled">{toast.text}</Alert> : undefined}
      </Snackbar>
    </Stack>
  );
}

/** Show sold-out products with a label, or hide them. Saves as soon as one is chosen. */
function SoldOutChoice({ value, onSaved }: { value: SoldOut; onSaved: (t: Toast) => void }) {
  const [choice, setChoice] = useState<SoldOut>(value);
  const [pending, startTransition] = useTransition();

  function choose(next: SoldOut) {
    if (next === choice) return;
    const was = choice;
    setChoice(next);
    startTransition(async () => {
      const r = await saveSoldOutDisplay(next);
      if (!r.ok) setChoice(was);
      onSaved(r.ok
        ? { kind: "success", text: next === "hide" ? "Sold-out products are now hidden from the website’s lists." : "Sold-out products now show with a Sold out label." }
        : { kind: "error", text: r.error });
    });
  }

  const option = (v: SoldOut, title: string, help: string) => (
    <FormControlLabel
      value={v}
      disabled={pending}
      control={<Radio />}
      sx={{ m: 0, p: 1.5, alignItems: "flex-start", borderRadius: 2.5, border: "1px solid", borderColor: choice === v ? "#6B4E37" : "#EFE7DD", bgcolor: choice === v ? "#FBF6F0" : "transparent" }}
      label={
        <Box sx={{ pt: 1 }}>
          <Typography sx={{ fontWeight: 600, fontSize: 15 }}>{title}</Typography>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{help}</Typography>
        </Box>
      }
    />
  );

  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Typography component="h2" id="sold-out-title" sx={{ fontWeight: 700, fontSize: 18 }}>When a product is out of stock</Typography>
      <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>Applies to the home page, shop, collections and search. It goes back to normal once you add stock.</Typography>
      <RadioGroup aria-labelledby="sold-out-title" value={choice} onChange={(e) => choose(e.target.value as SoldOut)} sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        {option("label", "Show it as Sold out", "The photo is faded with a Sold out label. Shoppers can still open it and save it to their wishlist.")}
        {option("hide", "Hide it", "It’s left out of every product list until it’s back in stock. Direct links to it still open.")}
      </RadioGroup>
    </Paper>
  );
}

function StockDialog({ item, onClose, onSaved }: { item: InventoryItem; onClose: () => void; onSaved: () => void }) {
  const [rows, setRows] = useState<StockRow[] | null>(null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [all, setAll] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const saving = useRef(false);

  useEffect(() => {
    let open = true;
    loadStock(item.id)
      .then((r) => {
        if (!open) return;
        if (r.ok) setRows(r.rows);
        else setError(r.error);
      })
      .catch(() => { if (open) setError("Couldn’t load the stock. Close this and try again."); });
    return () => { open = false; };
  }, [item.id]);

  const editable = (rows ?? []).filter((r) => !stockLocked(r));
  const shown = (r: StockRow) => typed[r.inventoryItemId] ?? String(r.available ?? "");
  const whole = (v: string) => /^\d{1,7}$/.test(v.trim());
  const changed = editable.filter((r) => shown(r).trim() !== String(r.available));
  const invalid = changed.some((r) => !whole(shown(r)));

  function save() {
    if (saving.current || invalid || changed.length === 0) return;
    saving.current = true;
    setError(null);
    startTransition(async () => {
      try {
        const r = await saveStock(item.id, changed.map((x) => ({ inventoryItemId: x.inventoryItemId, from: x.available!, to: Number(shown(x)) })));
        if (r.ok) return onSaved();
        setError(r.error);
        // Show the store's current numbers next to what was typed.
        const fresh = await loadStock(item.id);
        if (fresh.ok) setRows(fresh.rows);
      } catch {
        setError("Couldn’t reach the server. Check your connection and try again.");
      } finally {
        saving.current = false;
      }
    });
  }

  return (
    <Dialog open onClose={pending ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="stock-title">
      <DialogTitle id="stock-title" sx={{ fontWeight: 700 }}>Stock: {item.title}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert>}
        {!rows ? (
          !error && <Stack direction="row" spacing={1.5} role="status" sx={{ alignItems: "center", py: 3 }}><CircularProgress size={20} /><Typography>Loading stock…</Typography></Stack>
        ) : (
          <>
            {editable.length > 1 && (
              <Stack direction="row" spacing={1} sx={{ mb: 2, mt: 1, alignItems: "center" }}>
                <TextField size="small" label="Set every size to" value={all} onChange={(e) => setAll(e.target.value)} slotProps={{ htmlInput: { inputMode: "numeric" } }} sx={{ width: 170 }} />
                <Button variant="outlined" disabled={!whole(all) || pending} onClick={() => setTyped(Object.fromEntries(editable.map((r) => [r.inventoryItemId, String(Number(all))])))}>Fill in</Button>
              </Stack>
            )}
            <Table size="small" sx={TABLE_SX}>
              <TableHead>
                <TableRow><TableCell>Size / colour</TableCell><TableCell>Now</TableCell><TableCell sx={{ width: 150 }}>New stock</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => {
                  const name = r.label || item.title;
                  const locked = stockLocked(r);
                  return (
                    <TableRow key={r.inventoryItemId}>
                      <TableCell>
                        <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{r.label || "One size"}</Typography>
                        {r.sku && <Typography sx={{ fontSize: 12, color: "text.secondary", overflowWrap: "anywhere" }}>{r.sku}</Typography>}
                        {!locked && r.sellsWhenOut && <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Keeps selling at 0</Typography>}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700, color: r.available !== null && r.available <= 0 && !locked ? "#B42318" : undefined }}>{r.tracked ? r.available ?? "—" : "—"}</TableCell>
                      <TableCell>
                        {locked ? (
                          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{locked}</Typography>
                        ) : (
                          <TextField
                            size="small"
                            value={shown(r)}
                            disabled={pending}
                            error={changed.includes(r) && !whole(shown(r))}
                            onChange={(e) => setTyped((t) => ({ ...t, [r.inventoryItemId]: e.target.value }))}
                            slotProps={{ htmlInput: { inputMode: "numeric", "aria-label": `New stock for ${name}` } }}
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            {invalid && <Typography role="status" color="error" sx={{ fontSize: 13, mt: 1 }}>Stock must be a whole number, 0 or more.</Typography>}
            {item.variantsCount > rows.length && <Typography sx={{ fontSize: 13, mt: 1, color: "text.secondary" }}>Showing the first {rows.length} of {item.variantsCount} sizes. Change the rest in Shopify Admin.</Typography>}
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={pending}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={pending || !rows || invalid || changed.length === 0}>{pending ? "Saving…" : "Save stock"}</Button>
      </DialogActions>
    </Dialog>
  );
}

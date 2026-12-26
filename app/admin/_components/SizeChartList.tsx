"use client";
// The reusable size charts: a list, and a form with one row per size and one column per measurement.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Snackbar, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { SizeChart } from "@/lib/products/sizeChart";
import { deleteSizeChart, saveSizeChart } from "../size-chart-actions";
import { DeleteDialog } from "./DeleteDialog";
import { ImageField, SelectField, TextField as Field } from "./fields";
import { ActionsHeader, DARK, ListCard, TABLE_SX, from } from "./ListTable";

const blank = (): SizeChart => ({
  id: crypto.randomUUID().slice(0, 8),
  title: "",
  unit: "inches",
  sizes: ["S", "M", "L", "XL"],
  rows: [{ label: "Chest", values: ["", "", "", ""] }, { label: "Length", values: ["", "", "", ""] }],
  note: "",
  image: "",
});

export function SizeChartList({ charts }: { charts: SizeChart[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ chart: SizeChart; isNew: boolean } | null>(null);
  const [removing, setRemoving] = useState<SizeChart | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const done = (text: string) => {
    setEditing(null);
    setRemoving(null);
    setToast(text);
    router.refresh();
  };

  return (
    <ListCard
      title="All size charts"
      count={charts.length}
      tools={
        <Button variant="contained" startIcon={<Plus size={18} aria-hidden="true" />} onClick={() => setEditing({ chart: blank(), isNew: true })} sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" }, whiteSpace: "nowrap" }}>
          New size chart
        </Button>
      }
    >
      {charts.length === 0 ? (
        <Alert severity="info">There are no size charts yet. Click New size chart to make the first one.</Alert>
      ) : (
        <TableContainer sx={{ position: "relative" }}>
          <Table sx={TABLE_SX}>
            <TableHead>
              <TableRow>
                <TableCell>Size chart</TableCell>
                <TableCell sx={from("sm")}>Sizes</TableCell>
                <TableCell sx={from("md")}>Measurements</TableCell>
                <TableCell align="right"><ActionsHeader /></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {charts.map((c) => (
                <TableRow key={c.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{c.title}</TableCell>
                  <TableCell sx={from("sm")}>{c.sizes.join(", ")}</TableCell>
                  <TableCell sx={from("md")}>{c.rows.map((r) => r.label).join(", ")} ({c.unit})</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    <Tooltip title="Edit"><IconButton aria-label={`Edit ${c.title}`} onClick={() => setEditing({ chart: c, isNew: false })}><Pencil size={18} /></IconButton></Tooltip>
                    <Tooltip title="Delete"><IconButton color="error" aria-label={`Delete ${c.title}`} onClick={() => setRemoving(c)}><Trash2 size={18} /></IconButton></Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {editing && <ChartDialog key={editing.chart.id} initial={editing.chart} isNew={editing.isNew} onClose={() => setEditing(null)} onSaved={(title) => done(`${title} is saved.`)} />}
      {removing && (
        <DeleteDialog
          name={removing.title}
          what="size chart"
          detail="Products that use it will show no size guide until you choose another chart."
          confirmByTyping={false}
          onClose={() => setRemoving(null)}
          onDelete={() => deleteSizeChart(removing.id)}
          onDeleted={() => done(`${removing.title} is deleted.`)}
        />
      )}
      <Snackbar open={!!toast} autoHideDuration={5000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? <Alert severity="success" variant="filled" role="status" onClose={() => setToast(null)}>{toast}</Alert> : undefined}
      </Snackbar>
    </ListCard>
  );
}

function ChartDialog({ initial, isNew, onClose, onSaved }: { initial: SizeChart; isNew: boolean; onClose: () => void; onSaved: (title: string) => void }) {
  const [chart, setChart] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = (patch: Partial<SizeChart>) => setChart({ ...chart, ...patch });
  const setRow = (r: number, patch: Partial<SizeChart["rows"][number]>) => set({ rows: chart.rows.map((row, i) => (i === r ? { ...row, ...patch } : row)) });

  function save() {
    setError(null);
    startTransition(async () => {
      const r = await saveSizeChart(chart);
      if (!r.ok) return setError(r.error);
      onSaved(chart.title.trim());
    });
  }
  function close() {
    if (JSON.stringify(chart) === JSON.stringify(initial) || window.confirm("Close without saving this size chart?")) onClose();
  }

  return (
    <Dialog open onClose={pending ? undefined : close} fullWidth maxWidth="md">
      <DialogTitle>{isNew ? "New size chart" : `Edit ${initial.title}`}</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "2fr 1fr" } }}>
            <Field label="Name" value={chart.title} onChange={(title) => set({ title })} placeholder="e.g. Oversized Tee" required />
            <SelectField label="Measured in" value={chart.unit} options={[{ value: "inches", label: "Inches" }, { value: "cm", label: "Centimetres" }]} onChange={(unit) => set({ unit })} />
          </Box>

          <TableContainer sx={{ border: "1px solid #EAE2D7", borderRadius: 3 }}>
            <Table size="small" sx={{ minWidth: 160 + chart.rows.length * 140 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Size</TableCell>
                  {chart.rows.map((row, r) => (
                    <TableCell key={r}>
                      <Stack direction="row" sx={{ alignItems: "center" }}>
                        <TextField size="small" value={row.label} placeholder="e.g. Chest" onChange={(e) => setRow(r, { label: e.target.value })} slotProps={{ htmlInput: { "aria-label": `Measurement ${r + 1} name` } }} />
                        <Tooltip title="Remove measurement"><span>
                          <IconButton size="small" color="error" disabled={chart.rows.length === 1} aria-label={`Remove measurement ${row.label || r + 1}`} onClick={() => set({ rows: chart.rows.filter((_, i) => i !== r) })}><Trash2 size={16} /></IconButton>
                        </span></Tooltip>
                      </Stack>
                    </TableCell>
                  ))}
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {chart.sizes.map((size, s) => (
                  <TableRow key={s}>
                    <TableCell><TextField size="small" value={size} onChange={(e) => set({ sizes: chart.sizes.map((x, i) => (i === s ? e.target.value : x)) })} slotProps={{ htmlInput: { "aria-label": `Size ${s + 1} name` } }} sx={{ width: 90 }} /></TableCell>
                    {chart.rows.map((row, r) => (
                      <TableCell key={r}>
                        <TextField size="small" value={row.values[s] ?? ""} onChange={(e) => setRow(r, { values: chart.sizes.map((_, i) => (i === s ? e.target.value : row.values[i] ?? "")) })} slotProps={{ htmlInput: { "aria-label": `${row.label || `Measurement ${r + 1}`} for size ${size || s + 1}` } }} />
                      </TableCell>
                    ))}
                    <TableCell align="right">
                      <Tooltip title="Remove size"><span>
                        <IconButton size="small" color="error" disabled={chart.sizes.length === 1} aria-label={`Remove size ${size || s + 1}`} onClick={() => set({ sizes: chart.sizes.filter((_, i) => i !== s), rows: chart.rows.map((row) => ({ ...row, values: row.values.filter((_, i) => i !== s) })) })}><Trash2 size={16} /></IconButton>
                      </span></Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<Plus size={16} aria-hidden="true" />} disabled={chart.sizes.length >= 20} onClick={() => set({ sizes: [...chart.sizes, ""], rows: chart.rows.map((row) => ({ ...row, values: [...row.values, ""] })) })}>Add size</Button>
            <Button variant="outlined" startIcon={<Plus size={16} aria-hidden="true" />} disabled={chart.rows.length >= 10} onClick={() => set({ rows: [...chart.rows, { label: "", values: chart.sizes.map(() => "") }] })}>Add measurement</Button>
          </Stack>

          <Field label="Note" value={chart.note} onChange={(note) => set({ note })} multiline help="Optional, e.g. how to measure. Shown under the chart." />
          <ImageField label="Picture" value={chart.image} onChange={(image) => set({ image })} optional fit="contain" help="Optional: a drawing that shows where to measure." />
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Typography sx={{ flex: 1, pl: 2, fontSize: 13, color: "text.secondary" }}>{isNew ? "" : "Changes show on every product that uses this chart."}</Typography>
        <Button onClick={close} disabled={pending}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
      </DialogActions>
    </Dialog>
  );
}

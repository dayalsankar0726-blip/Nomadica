"use client";
// Footer link columns. Saved to Shopify's Navigation menu "footer". The header menu is fixed.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, IconButton, Paper, Snackbar, Stack, Tooltip, Typography } from "@mui/material";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { MENU_LIMITS, type SiteMenuItem } from "@/lib/content/default-menus";
import { isSafeHref } from "@/lib/content/links";
import { saveFooterLinks } from "../footer-actions";
import { LinkField, TextField } from "./fields";
import { useEditorGuard } from "./useEditorGuard";

type EditLink = { key: string; title: string; url: string };
type EditColumn = EditLink & { items: EditLink[] };
type Notice = { kind: "success" | "error"; text: string; problems?: string[] };

let nextKey = 0;
const newKey = () => `k${++nextKey}`;

const toEdit = (items: SiteMenuItem[]): EditColumn[] =>
  items.map((i) => ({ key: newKey(), title: i.title, url: i.url, items: i.items.map((c) => ({ key: newKey(), title: c.title, url: c.url })) }));

/** What gets saved (and compared for "unsaved changes"): the form without the row keys. */
const toFooter = (columns: EditColumn[]): SiteMenuItem[] =>
  columns.map((i) => ({ title: i.title.trim(), url: i.url.trim(), items: i.items.map((c) => ({ title: c.title.trim(), url: c.url.trim(), items: [] })) }));

function move<T>(list: T[], i: number, by: number): T[] {
  const next = [...list];
  const [it] = next.splice(i, 1);
  next.splice(i + by, 0, it);
  return next;
}

function OrderButtons({ name, index, count, onMove, onDelete, deleteLabel }: {
  name: string; index: number; count: number; onMove: (by: number) => void; onDelete: () => void; deleteLabel: string;
}) {
  return (
    <Stack direction="row" sx={{ alignItems: "center", flexShrink: 0 }}>
      <Tooltip title="Move up"><span><IconButton aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={18} /></IconButton></span></Tooltip>
      <Tooltip title="Move down"><span><IconButton aria-label={`Move ${name} down`} disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown size={18} /></IconButton></span></Tooltip>
      <Tooltip title={deleteLabel}><IconButton aria-label={`${deleteLabel}: ${name}`} onClick={onDelete}><Trash2 size={18} /></IconButton></Tooltip>
    </Stack>
  );
}

/** One link: label + where it goes, with move and delete buttons. */
function LinkRow({ link, index, count, onChange, onMove, onDelete }: {
  link: EditLink; index: number; count: number;
  onChange: (l: EditLink) => void; onMove: (by: number) => void; onDelete: () => void;
}) {
  const name = link.title.trim() || "this link";
  const badLink = link.url.trim() !== "" && !isSafeHref(link.url);
  return (
    <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ alignItems: { md: "flex-start" } }}>
      <Box sx={{ flex: 1, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1.4fr" }, "& .MuiTextField-root": { width: "100%" } }}>
        <TextField label="Label" value={link.title} onChange={(title) => onChange({ ...link, title })} required />
        <Box>
          <LinkField value={link.url} onChange={(url) => onChange({ ...link, url })} />
          {badLink && <Typography role="alert" sx={{ fontSize: 13, color: "error.main", mt: 0.5 }}>Start with / for a page on this site, or https:// for another website.</Typography>}
        </Box>
      </Box>
      <OrderButtons name={name} index={index} count={count} onMove={onMove} onDelete={onDelete} deleteLabel="Remove link" />
    </Stack>
  );
}

/** The footer columns, each with the links under it. */
function ColumnList({ columns, onChange }: { columns: EditColumn[]; onChange: (columns: EditColumn[]) => void }) {
  const setColumn = (i: number, column: EditColumn) => onChange(columns.map((x, j) => (j === i ? column : x)));
  const full = columns.length >= MENU_LIMITS.items;
  return (
    <>
      {columns.length === 0 && <Alert severity="info">No columns yet. Add one below.</Alert>}
      {columns.map((column, i) => {
        const name = column.title.trim() || "this column";
        return (
          <Box key={column.key} sx={{ border: "1px solid #EFE7DD", borderRadius: 2.5, p: { xs: 1.5, sm: 2 } }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start", "& .MuiTextField-root": { width: "100%" } }}>
              <Box sx={{ flex: 1 }}>
                <TextField label="Column title" value={column.title} onChange={(title) => setColumn(i, { ...column, title })} required />
              </Box>
              <OrderButtons name={name} index={i} count={columns.length} onMove={(by) => onChange(move(columns, i, by))} onDelete={() => onChange(columns.filter((_, j) => j !== i))} deleteLabel="Remove column" />
            </Stack>

            <Box sx={{ mt: 2, pl: { xs: 1.5, sm: 3 }, borderLeft: "3px solid #EFE7DD" }}>
              <Typography sx={{ fontSize: 13, fontWeight: 600, color: "text.secondary", mb: 1.5 }}>Links in &ldquo;{name}&rdquo;</Typography>
              <Stack spacing={2}>
                {column.items.map((link, c) => (
                  <LinkRow
                    key={link.key}
                    link={link}
                    index={c}
                    count={column.items.length}
                    onChange={(l) => setColumn(i, { ...column, items: column.items.map((x, j) => (j === c ? l : x)) })}
                    onMove={(by) => setColumn(i, { ...column, items: move(column.items, c, by) })}
                    onDelete={() => setColumn(i, { ...column, items: column.items.filter((_, j) => j !== c) })}
                  />
                ))}
              </Stack>
            </Box>

            <Box sx={{ mt: 1.5 }}>
              <Button
                size="small"
                startIcon={<Plus size={16} />}
                disabled={column.items.length >= MENU_LIMITS.items}
                onClick={() => setColumn(i, { ...column, items: [...column.items, { key: newKey(), title: "", url: "" }] })}
              >
                Add a link to this column
              </Button>
            </Box>
          </Box>
        );
      })}
      <Box>
        <Button
          variant="outlined"
          startIcon={<Plus size={16} />}
          disabled={full}
          onClick={() => onChange([...columns, { key: newKey(), title: "", url: "/", items: [{ key: newKey(), title: "", url: "" }] }])}
        >
          Add a column
        </Button>
        {full && <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 0.5 }}>That&apos;s the most the footer can hold ({MENU_LIMITS.items}).</Typography>}
      </Box>
    </>
  );
}

export function FooterLinksEditor({ initial, source, loadError }: { initial: SiteMenuItem[]; source: "demo" | "shopify" | "built-in"; loadError?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<EditColumn[]>(() => toEdit(initial));
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();
  const footer = toFooter(form);
  const guard = useEditorGuard(footer);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const saving = footer;
    startTransition(() => guard.once(async () => {
      const r = await saveFooterLinks(saving);
      if (r.ok) {
        guard.markSaved(saving);
        setNotice({ kind: "success", text: source === "demo" ? "Footer links saved (demo: only on this computer)." : "Footer links saved. The website shows them now." });
        router.refresh();
      } else {
        setNotice({ kind: "error", text: r.error, problems: r.problems });
      }
    }));
  }

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <Stack spacing={3}>
        {loadError ? (
          <Alert severity="warning">{loadError} The website is showing its built-in footer links, shown below.</Alert>
        ) : source === "demo" ? null : source === "built-in" ? (
          <Alert severity="info">The website shows its built-in footer links (below). When you save, they&apos;re stored in Shopify and the website uses your version from then on.</Alert>
        ) : (
          <Alert severity="info">This is the &ldquo;Footer menu&rdquo; from Shopify (Online Store &gt; Navigation). Changes made there show here too.</Alert>
        )}

        <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17 }}>Footer columns</Typography>
          <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>The Privacy Policy and Terms links are always shown under these.</Typography>
          <Stack spacing={2}><ColumnList columns={form} onChange={setForm} /></Stack>
        </Paper>

        <Box sx={{ position: "sticky", bottom: 0, py: 1.5, bgcolor: "background.default", display: "flex", justifyContent: "flex-end", gap: 1.5, alignItems: "center" }}>
          {guard.dirty && <Typography sx={{ fontSize: 14, color: "text.secondary" }}>Changes not saved</Typography>}
          <Button type="submit" variant="contained" disabled={pending}>{pending ? "Saving…" : "Save footer links"}</Button>
        </Box>
      </Stack>

      <Snackbar open={!!notice} autoHideDuration={notice?.kind === "error" ? null : 4000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {notice ? (
          <Alert severity={notice.kind} variant="filled" onClose={() => setNotice(null)}>
            {notice.text}
            {notice.problems && <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>{notice.problems.map((p) => <li key={p}>{p}</li>)}</Box>}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
}

"use client";
// Header menu and footer links. Saved to Shopify's Navigation menus ("main-menu" and "footer").
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, IconButton, Paper, Snackbar, Stack, Tooltip, Typography } from "@mui/material";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { MENU_LIMITS, type SiteMenuItem, type SiteMenus } from "@/lib/content/default-menus";
import { isSafeHref } from "@/lib/content/links";
import { saveSiteMenus } from "../menu-actions";
import { LinkField, TextField } from "./fields";
import { useEditorGuard } from "./useEditorGuard";

type EditLink = { key: string; title: string; url: string };
type EditItem = EditLink & { items: EditLink[] };
type Form = { header: EditItem[]; footer: EditItem[] };
type Notice = { kind: "success" | "error"; text: string; problems?: string[] };

let nextKey = 0;
const newKey = () => `k${++nextKey}`;

const toEdit = (items: SiteMenuItem[]): EditItem[] =>
  items.map((i) => ({ key: newKey(), title: i.title, url: i.url, items: i.items.map((c) => ({ key: newKey(), title: c.title, url: c.url })) }));

/** What gets saved (and compared for "unsaved changes"): the form without the row keys. */
const toMenus = (form: Form): SiteMenus => {
  const strip = (items: EditItem[]): SiteMenuItem[] =>
    items.map((i) => ({ title: i.title.trim(), url: i.url.trim(), items: i.items.map((c) => ({ title: c.title.trim(), url: c.url.trim(), items: [] })) }));
  return { header: strip(form.header), footer: strip(form.footer) };
};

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
function LinkRow({ link, index, count, onChange, onMove, onDelete, labelText = "Label" }: {
  link: EditLink; index: number; count: number; labelText?: string;
  onChange: (l: EditLink) => void; onMove: (by: number) => void; onDelete: () => void;
}) {
  const name = link.title.trim() || "this link";
  const badLink = link.url.trim() !== "" && !isSafeHref(link.url);
  return (
    <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ alignItems: { md: "flex-start" } }}>
      <Box sx={{ flex: 1, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1.4fr" }, "& .MuiTextField-root": { width: "100%" } }}>
        <TextField label={labelText} value={link.title} onChange={(title) => onChange({ ...link, title })} required />
        <Box>
          <LinkField value={link.url} onChange={(url) => onChange({ ...link, url })} />
          {badLink && <Typography role="alert" sx={{ fontSize: 13, color: "error.main", mt: 0.5 }}>Start with / for a page on this site, or https:// for another website.</Typography>}
        </Box>
      </Box>
      <OrderButtons name={name} index={index} count={count} onMove={onMove} onDelete={onDelete} deleteLabel="Remove link" />
    </Stack>
  );
}

function Card({ title, help, children }: { title: string; help: string; children: React.ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17 }}>{title}</Typography>
      <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>{help}</Typography>
      <Stack spacing={2}>{children}</Stack>
    </Paper>
  );
}

/**
 * A list of top items, each with links under it. Used for the header (links with an optional
 * dropdown) and the footer (columns with their links).
 */
function ItemList({ items, onChange, kind }: { items: EditItem[]; onChange: (items: EditItem[]) => void; kind: "header" | "footer" }) {
  const header = kind === "header";
  const setItem = (i: number, item: EditItem) => onChange(items.map((x, j) => (j === i ? item : x)));
  const full = items.length >= MENU_LIMITS.items;
  return (
    <>
      {items.length === 0 && (
        <Alert severity="info">{header ? "No links yet. Add one below." : "No columns yet. Add one below."}</Alert>
      )}
      {items.map((item, i) => {
        const name = item.title.trim() || (header ? "this link" : "this column");
        const childrenFull = item.items.length >= MENU_LIMITS.items;
        return (
          <Box key={item.key} sx={{ border: "1px solid #EFE7DD", borderRadius: 2.5, p: { xs: 1.5, sm: 2 } }}>
            {header ? (
              <LinkRow
                link={item}
                index={i}
                count={items.length}
                labelText="Label"
                onChange={(l) => setItem(i, { ...item, ...l })}
                onMove={(by) => onChange(move(items, i, by))}
                onDelete={() => onChange(items.filter((_, j) => j !== i))}
              />
            ) : (
              <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start", "& .MuiTextField-root": { width: "100%" } }}>
                <Box sx={{ flex: 1 }}>
                  <TextField label="Column title" value={item.title} onChange={(title) => setItem(i, { ...item, title })} required />
                </Box>
                <OrderButtons name={name} index={i} count={items.length} onMove={(by) => onChange(move(items, i, by))} onDelete={() => onChange(items.filter((_, j) => j !== i))} deleteLabel="Remove column" />
              </Stack>
            )}

            {(item.items.length > 0 || !header) && (
              <Box sx={{ mt: 2, pl: { xs: 1.5, sm: 3 }, borderLeft: "3px solid #EFE7DD" }}>
                <Typography sx={{ fontSize: 13, fontWeight: 600, color: "text.secondary", mb: 1.5 }}>
                  {header ? `Dropdown under “${name}”` : `Links in “${name}”`}
                </Typography>
                <Stack spacing={2}>
                  {item.items.map((child, c) => (
                    <LinkRow
                      key={child.key}
                      link={child}
                      index={c}
                      count={item.items.length}
                      onChange={(l) => setItem(i, { ...item, items: item.items.map((x, j) => (j === c ? l : x)) })}
                      onMove={(by) => setItem(i, { ...item, items: move(item.items, c, by) })}
                      onDelete={() => setItem(i, { ...item, items: item.items.filter((_, j) => j !== c) })}
                    />
                  ))}
                </Stack>
              </Box>
            )}

            <Box sx={{ mt: 1.5 }}>
              <Button
                size="small"
                startIcon={<Plus size={16} />}
                disabled={childrenFull}
                onClick={() => setItem(i, { ...item, items: [...item.items, { key: newKey(), title: "", url: "" }] })}
              >
                {header ? (item.items.length ? "Add a dropdown link" : "Add a dropdown under this link") : "Add a link to this column"}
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
          onClick={() => onChange([...items, { key: newKey(), title: "", url: header ? "" : "/", items: header ? [] : [{ key: newKey(), title: "", url: "" }] }])}
        >
          {header ? "Add a link" : "Add a column"}
        </Button>
        {full && <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 0.5 }}>That&apos;s the most this menu can hold ({MENU_LIMITS.items}).</Typography>}
      </Box>
    </>
  );
}

export function MenuEditor({ initial, source, loadError }: { initial: SiteMenus; source: "demo" | "shopify" | "built-in"; loadError?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(() => ({ header: toEdit(initial.header), footer: toEdit(initial.footer) }));
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();
  const menus = toMenus(form);
  const guard = useEditorGuard(menus);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const saving = menus;
    startTransition(() => guard.once(async () => {
      const r = await saveSiteMenus(saving);
      if (r.ok) {
        guard.markSaved(saving);
        setNotice({ kind: "success", text: source === "demo" ? "Menus saved (demo: only on this computer)." : "Menus saved. The website shows them now." });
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
          <Alert severity="warning">{loadError} The website is showing its built-in menus, shown below.</Alert>
        ) : source === "demo" ? null : source === "built-in" ? (
          <Alert severity="info">The website shows its built-in menus (below). When you save, they&apos;re stored in Shopify and the website uses your version from then on.</Alert>
        ) : (
          <Alert severity="info">These are the &ldquo;Main menu&rdquo; and &ldquo;Footer menu&rdquo; from Shopify (Online Store &gt; Navigation). Changes made there show here too.</Alert>
        )}

        <Card
          title="Header menu"
          help="The links across the top of every page, in this order. A link with links under it opens as a dropdown (like SHOP). On phones, Track Order, Help & FAQ and Contact Us are always added at the bottom of the menu."
        >
          <ItemList kind="header" items={form.header} onChange={(header) => setForm({ ...form, header })} />
        </Card>

        <Card
          title="Footer links"
          help="The link columns at the bottom of every page (like Shop, Help and Company). The Privacy Policy and Terms links are always shown."
        >
          <ItemList kind="footer" items={form.footer} onChange={(footer) => setForm({ ...form, footer })} />
        </Card>

        <Box sx={{ position: "sticky", bottom: 0, py: 1.5, bgcolor: "background.default", display: "flex", justifyContent: "flex-end", gap: 1.5, alignItems: "center" }}>
          {guard.dirty && <Typography sx={{ fontSize: 14, color: "text.secondary" }}>Changes not saved</Typography>}
          <Button type="submit" variant="contained" disabled={pending}>{pending ? "Saving…" : "Save menus"}</Button>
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

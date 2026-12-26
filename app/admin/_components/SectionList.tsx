"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Alert, Box, Button, Card, CardActionArea, CardContent, Dialog, DialogActions, DialogContent, DialogContentText,
  DialogTitle, IconButton, Paper, Snackbar, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography,
} from "@mui/material";
import { GripVertical, LayoutTemplate, Plus } from "lucide-react";
import { ShowSwitch } from "./fields";
import { LAYOUT_INFO } from "./ProductSectionFields";
import { ActionsHeader, DARK, ListCard, RowActions, ShownHeader, SrOnly, TABLE_SX, Thumb, from } from "./ListTable";
import { DEFAULT_ABOUT, DEFAULT_JOURNEY_BANNER, DEFAULT_TICKER, FREE_SHIPPING_TOKEN, SECTION_INFO, SECTION_TYPES, checkSection, type SectionType } from "@/lib/content/sections";
import { createSection, deleteSection, importDefaultLayout, reorderSections, setSectionActive, type ActionResult } from "../actions";
import type { ShopListKind } from "@/lib/content/shop-lists";
import { describeCollectionRow, useCollectionOptions, type CollectionOption } from "./useCollectionOptions";

export type ListedSection = { id: string; type: SectionType; position: number; is_active: boolean; data: Record<string, unknown> };
type Notice = { kind: "success" | "error"; text: string };

/** What the list needs to name collection rows the way the website shows them. */
type CollectionContext = { collections: CollectionOption[]; order: string[]; emptyLists: ShopListKind[] };

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const count = (v: unknown): number => (Array.isArray(v) ? v.length : 0);
const first = (v: unknown): Record<string, unknown> => (Array.isArray(v) && v[0] && typeof v[0] === "object" ? (v[0] as Record<string, unknown>) : {});

/** A one-line description and a thumbnail, so staff recognise each section in the list. */
function describe(s: ListedSection, ctx: CollectionContext): { title: string; detail: string; thumb?: string } {
  const info = SECTION_INFO[s.type] ?? { label: s.type };
  const d = s.data;
  switch (s.type) {
    case "hero_slider":
      return { title: info.label, detail: `${count(d.slides)} slide(s)`, thumb: str(first(d.slides).image) || undefined };
    case "image_banner":
      return { title: info.label, detail: str(d.label) || "No title yet", thumb: str(d.image) || undefined };
    case "image_grid":
      return { title: info.label, detail: str(d.title) || `${count(d.tiles)} images`, thumb: str(first(d.tiles).image) || undefined };
    case "product_row": {
      const picked = Array.isArray(d.productIds) ? d.productIds.length : 0;
      const source = d.source === "picked" ? (typeof d.spots === "number" ? `${picked} of ${d.spots} products selected` : `${picked} picked product${picked === 1 ? "" : "s"}`)
        : d.source === "new" ? "Follows Shop → New Arrivals" : d.source === "best" ? "Follows Shop → Best Sellers"
        : describeCollectionRow(
            { collectionHandle: str(d.collectionHandle), collectionSlot: typeof d.collectionSlot === "number" ? d.collectionSlot : undefined },
            ctx.collections,
            ctx.order,
          );
      const layout = LAYOUT_INFO[(str(d.layout) || "scroll") as keyof typeof LAYOUT_INFO]?.label ?? LAYOUT_INFO.scroll.label;
      const fallback = d.source === "new" ? "New Arrivals" : d.source === "best" ? "Bestsellers" : d.source === "collection" ? "Collection products" : info.label;
      return { title: str(d.title) || fallback, detail: `${source} · ${layout}` };
    }
    case "text_block":
      return { title: info.label, detail: str(d.heading) || "No heading yet" };
    case "video_row":
      return { title: info.label, detail: `${str(d.title) || "Untitled"} · ${count(d.videos)} video(s)` };
    case "ticker": {
      // Saved before it was editable: `{}`, which shows the built-in highlights.
      const items = Array.isArray(d.items) ? d.items : DEFAULT_TICKER.items;
      return {
        title: info.label,
        detail: items
          .map((it) => str((it as Record<string, unknown>)?.text).split(FREE_SHIPPING_TOKEN).join("(free-shipping amount)"))
          .filter(Boolean)
          .join(" · "),
      };
    }
    case "about":
      return { title: info.label, detail: str(d.heading) || DEFAULT_ABOUT.heading, thumb: str(d.image) || DEFAULT_ABOUT.image };
    case "journey_banner":
      return { title: info.label, detail: str(d.heading) || DEFAULT_JOURNEY_BANNER.heading, thumb: str(d.image) || DEFAULT_JOURNEY_BANNER.image };
    default:
      return { title: info.label, detail: info.help ?? "" };
  }
}

/** Why a section that is switched on still doesn't appear on the website, or null. */
function notShowing(s: ListedSection, ctx: CollectionContext): string | null {
  if (!s.is_active) return null;
  if (s.type === "testimonials") return "Not on the website yet: no reviews are connected";
  const source = s.type === "product_row" ? s.data.source : null;
  if (source === "new" && ctx.emptyLists.includes("new")) return "Not on the website yet: select products in Shop → New Arrivals";
  if (source === "best" && ctx.emptyLists.includes("best")) return "Not on the website yet: select products in Shop → Best Sellers";
  return null;
}

function Row({ s, ctx, busy, onToggle, onDelete }: { s: ListedSection; ctx: CollectionContext; busy: boolean; onToggle: () => void; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.id });
  const { title, detail, thumb } = describe(s, ctx);
  const info = SECTION_INFO[s.type];
  const waiting = notShowing(s, ctx);
  const unfinished = !s.is_active && !checkSection(s.type, s.data, true).ok;
  return (
    <TableRow
      ref={setNodeRef}
      hover
      sx={{
        position: "relative",
        zIndex: isDragging ? 2 : undefined,
        bgcolor: isDragging ? "#FBF7F2" : undefined,
        boxShadow: isDragging ? "0 6px 18px rgba(36,26,19,0.15)" : undefined,
        // Rows only move up and down.
        transform: CSS.Translate.toString(transform ? { ...transform, x: 0 } : null),
        transition,
        "& td": { opacity: s.is_active ? 1 : 0.7 },
      }}
    >
      <TableCell sx={{ width: 48, pr: "0 !important" }}>
        <Tooltip title="Drag to move">
          <IconButton size="small" aria-label={`Move ${title}`} sx={{ cursor: "grab", color: "text.secondary", touchAction: "none" }} {...attributes} {...listeners}>
            <GripVertical size={18} aria-hidden="true" />
          </IconButton>
        </Tooltip>
      </TableCell>
      <TableCell sx={{ py: 1.25 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Thumb src={thumb} icon={LayoutTemplate} wide />
          <Box sx={{ minWidth: 0 }}>
            {info?.editable ? (
              <Box component={Link} href={`/admin/sections/${s.id}`} sx={{ fontWeight: 600, fontSize: 15, color: "text.primary", textDecoration: "none", overflowWrap: "anywhere", "&:hover": { textDecoration: "underline" } }}>
                {title}
              </Box>
            ) : (
              <Typography sx={{ fontWeight: 600, fontSize: 15, overflowWrap: "anywhere" }}>{title}</Typography>
            )}
            <Typography sx={{ fontSize: 12, color: "text.secondary", overflowWrap: "anywhere", display: { md: "none" } }}>{detail}</Typography>
            {waiting && <Typography sx={{ fontSize: 12, fontWeight: 600, color: "#8A5A00" }}>{waiting}</Typography>}
            {!s.is_active && <Typography sx={{ fontSize: 12, fontWeight: 600, color: unfinished ? "#8A5A00" : "text.secondary" }}>{unfinished ? "Draft: not finished" : "Draft"}</Typography>}
          </Box>
        </Stack>
      </TableCell>
      <TableCell sx={{ ...from("md"), color: "text.secondary", maxWidth: 280, overflowWrap: "anywhere" }}>{detail}</TableCell>
      <TableCell sx={{ ...from("lg"), color: "text.secondary", whiteSpace: "nowrap" }}>{info?.label ?? s.type}</TableCell>
      <TableCell><ShowSwitch checked={s.is_active} onChange={onToggle} disabled={busy} name={title} /></TableCell>
      <TableCell align="right">
        <RowActions
          name={title}
          editHref={info?.editable ? `/admin/sections/${s.id}` : s.type === "journal" ? "/admin/articles" : undefined}
          editDisabledReason="This section's content is part of the site design. You can move, hide or delete it here."
          onDelete={onDelete}
          busy={busy}
        />
      </TableCell>
    </TableRow>
  );
}

export function SectionList({ initial, collectionOrder, emptyLists }: { initial: ListedSection[]; collectionOrder: string[]; emptyLists: ShopListKind[] }) {
  const router = useRouter();
  const collections = useCollectionOptions();
  const ctx: CollectionContext = { collections, order: collectionOrder, emptyLists };
  const [items, setItems] = useState(initial);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [picking, setPicking] = useState(false);
  const [confirming, setConfirming] = useState<ListedSection | null>(null);
  const [pending, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Keep the list in step with the server after each refresh.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setItems(initial);
  }

  const run = (fn: () => Promise<ActionResult>, ok?: string, onFail?: () => void) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        if (ok) setNotice({ kind: "success", text: ok });
        router.refresh();
      } else {
        onFail?.();
        setNotice({ kind: "error", text: r.error });
      }
    });

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const before = items;
    const next = arrayMove(items, items.findIndex((i) => i.id === e.active.id), items.findIndex((i) => i.id === e.over!.id));
    setItems(next);
    run(() => reorderSections(next.map((i) => i.id)), "New order saved. It is live on the website.", () => setItems(before));
  }

  function toggle(s: ListedSection) {
    const before = items;
    setItems(items.map((i) => (i.id === s.id ? { ...i, is_active: !i.is_active } : i)));
    run(() => setSectionActive(s.id, !s.is_active), s.is_active ? "Hidden from the website." : "Shown on the website.", () => setItems(before));
  }

  function remove(s: ListedSection) {
    setConfirming(null);
    const before = items;
    setItems(items.filter((i) => i.id !== s.id));
    run(() => deleteSection(s.id), "Section deleted.", () => setItems(before));
  }

  function add(type: SectionType) {
    startTransition(async () => {
      const r = await createSection(type);
      if (r.ok && r.id) router.push(`/admin/sections/${r.id}`);
      else if (!r.ok) setNotice({ kind: "error", text: r.error });
    });
  }

  const snackbar = (
    <Snackbar open={!!notice} autoHideDuration={notice?.kind === "error" ? null : 4000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
      {notice ? <Alert severity={notice.kind} variant="filled" onClose={() => setNotice(null)}>{notice.text}</Alert> : undefined}
    </Snackbar>
  );

  if (items.length === 0) {
    return (
      <Paper sx={{ p: 3 }}>
        <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
          <Typography variant="h2" component="h2">Start from the current home page</Typography>
          <Typography color="text.secondary">
            The website is showing its built-in layout. Copy it here once, then you can edit, reorder, hide and add sections.
          </Typography>
          <Button variant="contained" disabled={pending} onClick={() => run(importDefaultLayout, "Layout copied. You can start editing.")}>
            {pending ? "Copying…" : "Copy the current layout"}
          </Button>
        </Stack>
        {snackbar}
      </Paper>
    );
  }

  return (
    <ListCard
      title="Home page sections"
      count={items.length}
      tools={<Button variant="contained" onClick={() => setPicking(true)} startIcon={<Plus size={18} aria-hidden="true" />} sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" }, whiteSpace: "nowrap" }}>Add section</Button>}
    >
      <Typography sx={{ fontSize: 13, color: "text.secondary", mb: 1.5 }}>Top to bottom, in the order they appear on the home page. Drag a row by its handle to move it.</Typography>
      {items.every((s) => !s.is_active) && (
        <Alert severity="warning" sx={{ mb: 1.5 }}>Every section is hidden, so the website shows its original home page instead. Show at least one section to use your own.</Alert>
      )}
      <DndContext id="admin-sections" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <TableContainer sx={{ position: "relative" }}>
          <Table sx={TABLE_SX}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 48 }}><SrOnly>Move</SrOnly></TableCell>
                <TableCell>Section</TableCell>
                <TableCell sx={from("md")}>Shows</TableCell>
                <TableCell sx={from("lg")}>Type</TableCell>
                <TableCell><ShownHeader /></TableCell>
                <TableCell align="right"><ActionsHeader /></TableCell>
              </TableRow>
            </TableHead>
            <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <TableBody>
                {items.map((s) => (
                  <Row key={s.id} s={s} ctx={ctx} busy={pending} onToggle={() => toggle(s)} onDelete={() => setConfirming(s)} />
                ))}
              </TableBody>
            </SortableContext>
          </Table>
        </TableContainer>
      </DndContext>

      <Dialog open={picking} onClose={() => setPicking(false)} fullWidth maxWidth="md">
        <DialogTitle>Add a section</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>It is added at the bottom, hidden, so you can fill it in before anyone sees it.</DialogContentText>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "1fr 1fr 1fr" } }}>
            {SECTION_TYPES.filter((t) => SECTION_INFO[t].editable).map((t) => (
              <Card key={t} variant="outlined">
                <CardActionArea disabled={pending} onClick={() => add(t)} sx={{ height: "100%" }}>
                  <CardContent>
                    <Typography sx={{ fontWeight: 700 }}>{SECTION_INFO[t].label}</Typography>
                    <Typography variant="body2" color="text.secondary">{SECTION_INFO[t].help}</Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </DialogContent>
        <DialogActions><Button onClick={() => setPicking(false)}>Cancel</Button></DialogActions>
      </Dialog>

      <Dialog open={!!confirming} onClose={() => setConfirming(null)}>
        <DialogTitle>Delete this section?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            &ldquo;{confirming ? describe(confirming, ctx).title : ""}&rdquo; will be removed for good. To keep it for later, switch it to Hidden instead.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => confirming && remove(confirming)}>Delete</Button>
        </DialogActions>
      </Dialog>
      {snackbar}
    </ListCard>
  );
}

"use client";
// Add / edit a Shopify product: its photos and its details, nothing else. Where it shows is chosen
// on the website pages, and hiding it is a switch in the Products list. The details panel has a
// General tab and one for sizes, size chart, colours, limited quantity and stock.
import { useEffect, useRef, useState, useTransition } from "react";
import { useEditorGuard } from "./useEditorGuard";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert, Autocomplete, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  IconButton, InputAdornment, MenuItem, Paper, Snackbar, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import { ArrowLeft, Percent, Plus, Star, Trash2, Type } from "lucide-react";
import { htmlToText } from "@/lib/content/collections";
import {
  MAX_IMAGES, MAX_OPTIONS, MIN_IMAGES, MAX_VARIANTS, buildVariantRows, changeOptionValues, isPrintOnDemand, parseTags, priceProblem, setColourSize, usedOptions,
  type AdminProductDetail, type ProductImage, type ProductOption, type ProductStatus, type ProductVariantRow,
} from "@/lib/content/products";
import { SHOP_LISTS, type ShopListSlug } from "@/lib/content/shop-lists";
import { colourHex, isColourOption, isSizeOption, limitedText } from "@/lib/products/details";
import { automaticChartId, sizesMissingFrom, type SizeChart } from "@/lib/products/sizeChart";
import { deleteProduct, saveProduct } from "../actions";
import { ColourPicker, SizePicker, limitedDigits } from "./SizeAndColours";
import { useImageUpload } from "./fields";

const BROWN = "#6B4E37";
const DARK = "#241A13";
const numericId = (gid: string) => gid.split("/").pop() ?? "";
const STATUS_LABEL: Record<ProductStatus, string> = { ACTIVE: "Active", DRAFT: "Draft", ARCHIVED: "Archived" };
const PRODUCT_TYPES = ["T-Shirt", "Oversized T-Shirt", "Hoodie", "Sweatshirt", "Cap", "Tote Bag", "Mug"];

const lastUpdate = (iso?: string) =>
  !iso || Number.isNaN(Date.parse(iso))
    ? "Saved in Shopify"
    : "Last update " + new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).replace(",", " at");

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <Typography component="span" sx={{ display: "block", fontSize: 14, fontWeight: 600, mb: 0.75 }}>
      {children}{required && <Box component="span" sx={{ color: "error.main" }}> *</Box>}
    </Typography>
  );
}

// --- Gallery -----------------------------------------------------------------------------

function Gallery({ images, onChange, missing }: { images: ProductImage[]; onChange: (i: ProductImage[]) => void; missing?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(images);
  useEffect(() => { latest.current = images; }, [images]);
  const { upload, busy, status, accept } = useImageUpload((url) => {
    const next = [...latest.current, { url, alt: "" }];
    latest.current = next;
    onChange(next);
  });
  const [skipped, setSkipped] = useState(0);
  // Uploads the chosen photos one after another, up to the image limit.
  async function uploadMany(files: File[]) {
    const room = MAX_IMAGES - latest.current.length;
    setSkipped(Math.max(0, files.length - room));
    for (const f of files.slice(0, Math.max(0, room))) await upload(f);
  }
  const [altFor, setAltFor] = useState<number | null>(null);
  const [altText, setAltText] = useState("");

  const makeCover = (i: number) => onChange([images[i], ...images.filter((_, j) => j !== i)]);
  const remove = (i: number) => onChange(images.filter((_, j) => j !== i));

  const tile = (img: ProductImage, i: number, cover?: boolean) => (
      <Box key={img.id ?? img.url} sx={{ position: "relative", aspectRatio: "1 / 1", borderRadius: 3, overflow: "hidden", border: "1px solid #EAE2D7", bgcolor: "#F4ECE2", "&:hover .tile-actions, &:focus-within .tile-actions": { opacity: 1 } }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img.url} alt={img.alt} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        {cover && <Chip label="Cover" size="small" sx={{ position: "absolute", left: 10, bottom: 10, bgcolor: "#fff", fontWeight: 600 }} />}
        {img.colour && <Chip label={img.colour} size="small" sx={{ position: "absolute", right: 10, bottom: 10, maxWidth: "60%", bgcolor: "#fff", fontWeight: 600 }} />}
        <Stack
          className="tile-actions"
          direction="row"
          spacing={0.5}
          sx={{ position: "absolute", top: 6, right: 6, opacity: { xs: 1, md: 0 }, transition: "opacity .15s", "& button": { bgcolor: "rgba(255,255,255,0.92)", width: 34, height: 34, "&:hover": { bgcolor: "#fff" } } }}
        >
          {!cover && <Tooltip title="Make cover"><IconButton aria-label={`Make image ${i + 1} the cover`} onClick={() => makeCover(i)}><Star size={16} /></IconButton></Tooltip>}
          <Tooltip title="Alt text"><IconButton aria-label={`Alt text for image ${i + 1}`} onClick={() => { setAltFor(i); setAltText(img.alt); }}><Type size={16} /></IconButton></Tooltip>
          <Tooltip title="Remove"><IconButton aria-label={`Remove image ${i + 1}`} onClick={() => remove(i)} sx={{ color: "error.main" }}><Trash2 size={16} /></IconButton></Tooltip>
        </Stack>
      </Box>
  );

  const empty = images.length === 0;
  const addTile = images.length < MAX_IMAGES && (
    <Box
      component="button"
      type="button"
      onClick={() => input.current?.click()}
      disabled={busy}
      aria-label="Add an image"
      sx={{
        ...(empty ? { gridColumn: "1 / -1", minHeight: 260 } : { aspectRatio: "1 / 1" }), borderRadius: 3, border: `2px dashed ${missing ? "#B42318" : `${BROWN}66`}`, bgcolor: "#FBF7F2", color: BROWN, cursor: "pointer",
        display: "grid", placeItems: "center", font: "inherit", "&:hover": { bgcolor: "#F4ECE2" }, "&:focus-visible": { outline: `2px solid ${BROWN}`, outlineOffset: 2 },
      }}
    >
      <Stack sx={{ alignItems: "center", gap: 0.5 }}>
        <Plus size={26} aria-hidden="true" />
        <Typography sx={{ fontSize: 12, fontWeight: 600 }}>{busy ? "Uploading…" : empty ? "Add the cover image" : "Add image"}</Typography>
        {empty && !busy && <Typography sx={{ fontSize: 12, color: "text.secondary" }}>The first image is the one customers see in the shop</Typography>}
      </Stack>
    </Box>
  );

  return (
    <Paper sx={{ p: 2 }}>
      <input ref={input} type="file" accept={accept} multiple hidden aria-hidden="true" tabIndex={-1} onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (files.length) void uploadMany(files); }} />
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "baseline", mb: 1.5 }}>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 16 }}>
          Product images<Box component="span" sx={{ color: "error.main" }}> *</Box>
        </Typography>
        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{images.length} of {MAX_IMAGES}</Typography>
      </Stack>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1.15fr 1fr" } }}>
        {images[0] ? tile(images[0], 0, true) : addTile}
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "1fr 1fr", alignContent: "start" }}>
          {images.slice(1).map((img, k) => tile(img, k + 1))}
          {images[0] && addTile}
        </Box>
      </Box>
      <Typography sx={{ fontSize: 12, color: (status && !busy) || missing || skipped ? "error.main" : "text.secondary", mt: 1.25 }} role="status">
        {status && !busy
          ? status
          : skipped
            ? `Only ${MAX_IMAGES} images fit, so ${skipped} photo${skipped === 1 ? " was" : "s were"} left out.`
            : missing
              ? "Add at least one image. The first one is the cover customers see."
              : `At least 1, up to ${MAX_IMAGES} images · pick several at once · the first is the cover · JPG, PNG or WebP up to 5 MB, square 2048 × 2048 px looks best`}
      </Typography>

      <Dialog open={altFor !== null} onClose={() => setAltFor(null)} fullWidth maxWidth="xs">
        <DialogTitle>Image description</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>Describe the photo for people using screen readers, e.g. “Black travel tee with a mountain print”.</DialogContentText>
          <TextField autoFocus fullWidth label="Alt text" value={altText} onChange={(e) => setAltText(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAltFor(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => { if (altFor !== null) onChange(images.map((x, j) => (j === altFor ? { ...x, alt: altText } : x))); setAltFor(null); }}>Done</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}

// --- Variants (Advanced tab) ---------------------------------------------------------------

function VariantsTable({ rows, optionNames, lockSku, onChange }: {
  rows: ProductVariantRow[]; optionNames: string[]; lockSku: boolean; onChange: (rows: ProductVariantRow[]) => void;
}) {
  const update = (i: number, patch: Partial<ProductVariantRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const money = { startAdornment: <InputAdornment position="start">₹</InputAdornment> };
  return (
    <TableContainer sx={{ border: "1px solid #EAE2D7", borderRadius: 3 }}>
      <Table size="small" sx={{ minWidth: 600 }}>
        <TableHead>
          <TableRow sx={{ "& th": { fontWeight: 700, color: "text.secondary", fontSize: 12 } }}>
            <TableCell>{optionNames.length ? optionNames.join(" / ") : "Variant"}</TableCell>
            <TableCell>Price *</TableCell>
            <TableCell>Compare-at</TableCell>
            <TableCell>SKU</TableCell>
            <TableCell>Stock</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r, i) => {
            const name = r.options.length ? r.options.join(" / ") : "Default";
            return (
              <TableRow key={r.id ?? r.options.join("/")}>
                <TableCell sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{name}</TableCell>
                <TableCell><TextField size="small" value={r.price} onChange={(e) => update(i, { price: e.target.value })} slotProps={{ input: money, htmlInput: { "aria-label": `Price for ${name}`, inputMode: "decimal" } }} sx={{ minWidth: 110 }} /></TableCell>
                <TableCell><TextField size="small" value={r.compareAtPrice} onChange={(e) => update(i, { compareAtPrice: e.target.value })} slotProps={{ input: money, htmlInput: { "aria-label": `Compare-at price for ${name}`, inputMode: "decimal" } }} sx={{ minWidth: 110 }} /></TableCell>
                <TableCell><TextField size="small" value={r.sku} disabled={lockSku && !!r.id} onChange={(e) => update(i, { sku: e.target.value })} slotProps={{ htmlInput: { "aria-label": `SKU for ${name}` } }} sx={{ minWidth: 120 }} /></TableCell>
                <TableCell><TextField size="small" type="number" value={r.stock} onChange={(e) => update(i, { stock: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} slotProps={{ htmlInput: { "aria-label": `Stock for ${name}`, min: 0 } }} sx={{ width: 90 }} /></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

// --- Editor ------------------------------------------------------------------------------

/** Another option a few products have besides size and colour, like Fabric. */
function OtherOption({ option, onChange, onRemove }: { option: ProductOption; onChange: (values: string[]) => void; onRemove: () => void }) {
  const [text, setText] = useState(option.values.join(", "));
  return (
    <Section title={option.name} help="Separate the choices with commas.">
      <Stack direction="row" spacing={1}>
        <TextField
          fullWidth
          size="small"
          value={text}
          onChange={(e) => { setText(e.target.value); const v = parseTags(e.target.value); if (v.length) onChange(v); }}
          onBlur={() => setText(option.values.join(", "))}
          slotProps={{ htmlInput: { "aria-label": `${option.name} choices` } }}
        />
        <Tooltip title="Remove option"><IconButton aria-label={`Remove option ${option.name}`} color="error" onClick={onRemove}><Trash2 size={18} /></IconButton></Tooltip>
      </Stack>
    </Section>
  );
}

/** One titled block of the sizes and stock tab. */
function Section({ title, help, children }: { title: string; help?: string; children: React.ReactNode }) {
  return (
    <Box component="section" sx={{ "& + &": { borderTop: "1px solid #F1E9DF", pt: 2.5 } }}>
      <Typography component="h3" sx={{ fontWeight: 700, fontSize: 15 }}>{title}</Typography>
      {help && <Typography sx={{ fontSize: 13, color: "text.secondary", mb: 1.25 }}>{help}</Typography>}
      {children}
    </Box>
  );
}

const DEFAULT_SIZES: ProductOption[] = [{ name: "Size", values: ["S", "M", "L", "XL"] }];

export function ProductEditor({ product, charts, added, from }: {
  product: AdminProductDetail | null;
  /** Size charts to choose from. */
  charts: SizeChart[];
  /** Just added: "ok", or "check" when part of it wasn't saved. */
  added?: "ok" | "check";
  /** The Shop page whose Edit button opened this; the back arrow returns there. */
  from?: ShopListSlug;
}) {
  const back = from ? { href: `/admin/shop/${from}`, title: SHOP_LISTS[from].title } : { href: "/admin/products", title: "Products" };
  const router = useRouter();
  const isNew = product === null;
  const initialDescription = htmlToText(product?.description ?? "");
  const pod = !!product && isPrintOnDemand(product);

  const [title, setTitle] = useState(product?.title ?? "");
  const [description, setDescription] = useState(initialDescription);
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "DRAFT");
  const [vendor, setVendor] = useState(product?.vendor ?? "Nomadica");
  const [productType, setProductType] = useState(product?.productType ?? "T-Shirt");
  const [tags, setTags] = useState<string[]>(product?.tags ?? []);
  const [images, setImages] = useState<ProductImage[]>(product?.images ?? []);
  const [options, setOptions] = useState<ProductOption[]>(product ? usedOptions(product.options, product.variants) : DEFAULT_SIZES);
  const [rows, setRows] = useState<ProductVariantRow[]>(product?.variants.map((v) => ({ ...v, stockWas: v.stock })) ?? buildVariantRows(DEFAULT_SIZES, [], { price: "" }));
  const [shades, setShades] = useState(product?.colours ?? []);
  // Undefined until someone chooses: T-shirts then get the T-shirt chart by themselves.
  const [sizeChart, setSizeChart] = useState(product?.sizeChart);
  const [limited, setLimited] = useState(product?.limited ? String(product.limited) : "");
  const [tab, setTab] = useState<"general" | "advanced">("general");
  const [toast, setToast] = useState<{ kind: "success" | "warning" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const [triedSave, setTriedSave] = useState(false);
  const imagesMissing = triedSave && images.length < MIN_IMAGES;
  const [typed, setTyped] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // After a save, new photos and sizes get their Shopify ids, so the next save updates them
  // instead of adding them again.
  const [seen, setSeen] = useState(product?.updatedAt);
  if (product && product.updatedAt !== seen) {
    setSeen(product.updatedAt);
    if (product.images.length === images.length) setImages(images.map((img, i) => (img.id ? img : { ...img, id: product.images[i].id })));
    const saved = new Map(product.variants.map((v) => [v.options.join("/").toLowerCase(), v]));
    setRows(rows.map((r) => {
      const now = r.id ? undefined : saved.get(r.options.join("/").toLowerCase());
      return now ? { ...r, id: now.id, inventoryItemId: now.inventoryItemId, stockWas: r.stock } : r;
    }));
  }

  const at = { size: options.findIndex((o) => isSizeOption(o.name)), colour: options.findIndex((o) => isColourOption(o.name)) };
  const sizes = options[at.size]?.values ?? [];
  const colourNames = options[at.colour]?.values ?? [];
  const colours = colourNames.map((name) => ({ name, hex: colourHex(name, shades), limited: shades.find((c) => c.name.toLowerCase() === name.toLowerCase())?.limited ?? null }));
  /** The sizes one colour comes in. */
  const sizesOf = (colour: string) =>
    at.size < 0 ? [] : sizes.filter((s) => rows.some((r) => r.options[at.colour]?.toLowerCase() === colour.toLowerCase() && r.options[at.size]?.toLowerCase() === s.toLowerCase()));
  const others = options.filter((o) => !isSizeOption(o.name) && !isColourOption(o.name));
  const chartId = sizeChart ?? automaticChartId({ productType, name: title });
  const chart = charts.find((c) => c.id === chartId);
  const chartMissing = chart ? sizesMissingFrom(chart, sizes) : [];

  // General tab: one price (and discount) for every variant, when they all match.
  const samePrice = rows.every((r) => r.price === rows[0]?.price && r.compareAtPrice === rows[0]?.compareAtPrice);
  const price = samePrice ? rows[0]?.price ?? "" : "";
  const compareAt = samePrice ? rows[0]?.compareAtPrice ?? "" : "";
  const discountFrom = (p: string, c: string) => (Number(c) > Number(p) && Number(p) > 0 ? String(Math.round((1 - Number(p) / Number(c)) * 100)) : "");
  const [discount, setDiscount] = useState(discountFrom(price, compareAt));
  const compareFor = (p: string, d: string) => {
    const pct = Number(d);
    if (!p || !(pct > 0 && pct < 95) || !(Number(p) > 0)) return "";
    return String(Math.round(Number(p) / (1 - pct / 100)));
  };
  function setAllPrice(p: string) {
    setRows(rows.map((r) => ({ ...r, price: p, compareAtPrice: compareFor(p, discount) })));
  }
  function setAllDiscount(d: string) {
    setDiscount(d);
    const p = price || rows[0]?.price || "";
    setRows(rows.map((r) => ({ ...r, price: p, compareAtPrice: compareFor(p, d) })));
  }

  function changeOptions(next: ProductOption[]): boolean {
    return changeRows(next, changeOptionValues(options, rows, next));
  }
  /** Puts in new options and rows, unless there are too many or a colour would have no size left. */
  function changeRows(next: ProductOption[], nextRows: ProductVariantRow[]): boolean {
    const refuse = (text: string) => { setToast({ kind: "error", text }); return false; };
    if (nextRows.length > MAX_VARIANTS) return refuse(`That makes ${nextRows.length} size and colour combinations. Up to ${MAX_VARIANTS} fit in one product.`);
    const colourAt = next.findIndex((o) => isColourOption(o.name));
    const empty = next[colourAt]?.values.filter((c) => !nextRows.some((r) => r.options[colourAt]?.toLowerCase() === c.toLowerCase())) ?? [];
    if (empty.length) return refuse(`${empty.join(", ")} would have no size left. Add another size to it first, or remove the colour.`);
    setOptions(usedOptions(next, nextRows));
    setRows(nextRows);
    return true;
  }
  /** Sets the sizes or colours; the option itself comes and goes with its first and last value. */
  function setValues(is: (name: unknown) => boolean, name: string, values: string[]): boolean {
    const has = options.some((o) => is(o.name));
    if (!has && options.length >= MAX_OPTIONS) {
      setToast({ kind: "error", text: `A product can have up to ${MAX_OPTIONS} kinds of choices.` });
      return false;
    }
    return changeOptions(has ? options.map((o) => (is(o.name) ? { ...o, values } : o)).filter((o) => o.values.length) : [...options, { name, values }]);
  }
  function addColours(names: string[]) {
    if (!setValues(isColourOption, "Colour", [...colourNames, ...names])) return;
    // The product's own number moves to its first colour: from now on each colour has its own.
    if (!colourNames.length && Number(limited) >= 1) setColour(names[0], { limited: Number(limited) });
    setLimited("");
  }
  function setColour(name: string, patch: { hex?: string; limited?: number | null }) {
    const now = colours.find((c) => c.name === name) ?? { name, hex: colourHex(name, shades), limited: null };
    setShades([...shades.filter((c) => c.name.toLowerCase() !== name.toLowerCase()), { ...now, ...patch }]);
  }
  function removeColour(name: string) {
    if (!setValues(isColourOption, "Colour", colourNames.filter((c) => c !== name))) return;
    setShades(shades.filter((c) => c.name.toLowerCase() !== name.toLowerCase()));
    setImages(images.map((img) => (img.colour?.toLowerCase() === name.toLowerCase() ? { ...img, colour: undefined } : img)));
  }

  const form = {
    title, description, status, vendor, productType, tags, options, sizeChart, limited, shades,
    // Without ids: they arrive after a save and aren't something the admin changed.
    images: images.map(({ url, alt, colour }) => ({ url, alt, colour })),
    rows: rows.map((r) => ({ options: r.options, price: r.price, compareAtPrice: r.compareAtPrice, sku: r.sku, stock: r.stock })),
  };
  const guard = useEditorGuard(form);

  function save(mode: "draft" | "publish" | "keep") {
    // Collect every problem so staff can fix them all in one go, not one per click.
    const problems: string[] = [];
    if (images.length < MIN_IMAGES) problems.push("Add at least one product image.");
    if (!title.trim()) problems.push("Add a product name.");
    if (limited && !(Number(limited) >= 1)) problems.push("“Only … left” needs a number from 1, or leave it empty.");
    const priceIssue = rows.map((r) => priceProblem(r.price)).find(Boolean);
    const compareIssue = rows.map((r) => (r.compareAtPrice.trim() ? priceProblem(r.compareAtPrice) : null)).find(Boolean);
    if (priceIssue) problems.push(priceIssue);
    if (compareIssue) problems.push(`Original price: ${compareIssue}`);
    if (problems.length) {
      setTriedSave(true);
      if (priceIssue || compareIssue) setTab(samePrice ? "general" : "advanced");
      return setToast({ kind: "error", text: problems.length === 1 ? problems[0] : `Fix ${problems.length} things before saving: ${problems.join(" ")}` });
    }
    const nextStatus: ProductStatus = mode === "draft" ? "DRAFT" : mode === "publish" ? "ACTIVE" : status;
    startTransition(() => guard.once(async () => {
      const r = await saveProduct(product?.id ?? null, {
        title,
        description,
        descriptionChanged: description !== initialDescription,
        status: nextStatus,
        vendor,
        productType,
        tags,
        images,
        options,
        variants: rows.map((row) => ({ ...row, price: row.price.trim(), compareAtPrice: row.compareAtPrice.trim() })),
        colours,
        sizeChart,
        limited: limited && !colours.length ? Number(limited) : null,
        // Publishing shows it; any other save leaves the Products list's switch as it is.
        ...(mode === "publish" ? { published: true } : {}),
      });
      if (!r.ok) return setToast({ kind: "error", text: r.error });
      setStatus(nextStatus);
      guard.markSaved({ ...form, status: nextStatus });
      // The numbers just saved are what the next change starts from.
      if (!r.warning) setRows((now) => now.map((x) => (x.id ? { ...x, stockWas: rows.find((s) => s.id === x.id)?.stock ?? x.stockWas } : x)));
      if (isNew && r.id) return router.replace(`/admin/products/${numericId(r.id)}?added=${r.warning ? "check" : "ok"}`);
      setToast({ kind: r.warning ? "warning" : "success", text: r.message ?? "Saved." });
      router.refresh();
    }));
  }

  function confirmDelete() {
    if (!product) return;
    setDeleteError(null);
    startTransition(async () => {
      const r = await deleteProduct(product.id, typed);
      if (!r.ok) return setDeleteError(r.error);
      router.replace(back.href);
      router.refresh();
    });
  }

  const live = !isNew && product.status === "ACTIVE";

  return (
    <Box component="form" noValidate onSubmit={(e: React.FormEvent) => { e.preventDefault(); save(live ? "keep" : "publish"); }}>
      {/* Header bar */}
      <Paper sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Tooltip title={`Back to ${back.title}`}>
          <IconButton component={Link} href={back.href} aria-label={`Back to ${back.title}`} sx={{ border: "1px solid #EAE2D7", borderRadius: 2.5 }}>
            <ArrowLeft size={18} />
          </IconButton>
        </Tooltip>
        <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
          <Typography component="h1" sx={{ fontWeight: 700, fontSize: 20, lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {isNew ? "Add new product" : product.title}
          </Typography>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            {isNew ? "Not saved yet · saved straight into Shopify" : lastUpdate(product.updatedAt)}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          {!isNew && (
            <Tooltip title="Delete product">
              <IconButton aria-label="Delete product" onClick={() => { setTyped(""); setDeleteError(null); setDeleting(true); }} sx={{ border: "1px solid #F3C9C4", borderRadius: 2.5, color: "error.main", bgcolor: "#FDF3F2" }}>
                <Trash2 size={18} />
              </IconButton>
            </Tooltip>
          )}
          {live ? (
            <Button type="submit" variant="contained" disabled={pending} sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" }, px: 3 }}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
          ) : (
            <>
              <Button variant="outlined" disabled={pending} onClick={() => save("draft")} sx={{ borderColor: "#D9CBBB", color: "text.primary" }}>Save draft</Button>
              <Button type="submit" variant="contained" disabled={pending} sx={{ px: 3 }}>{pending ? "Saving…" : "Publish"}</Button>
            </>
          )}
        </Stack>
      </Paper>

      {added === "ok" && (
        <Alert severity="success" sx={{ mb: 2.5 }}>
          Product added. Customers see it once you select it on a page: <Link href="/admin/home-page">Home</Link>, <Link href="/admin/shop/shop-all">Shop All</Link>, <Link href="/admin/shop/new-arrivals">New Arrivals</Link>, <Link href="/admin/shop/best-sellers">Best Sellers</Link> or a <Link href="/admin/collections">collection</Link>.
        </Alert>
      )}
      {added === "check" && <Alert severity="warning" sx={{ mb: 2.5 }}>Product added, but part of it wasn’t saved. Check the colours, size chart and “Only … left”, then save again.</Alert>}

      {pod && (
        <Alert severity="warning" sx={{ mb: 2.5 }}>
          This product comes from the print-on-demand app (Unitee). Its sizes, colours and SKUs are linked to printing, so they are locked here; change them in Unitee. Everything else can be edited.
        </Alert>
      )}

      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 5fr) minmax(0, 6fr)" }, alignItems: "start" }}>
        {/* Left column */}
        <Gallery images={images} onChange={setImages} missing={imagesMissing} />

        {/* Right column: product details */}
        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 1, mb: 2 }}>
            <Box>
              <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18 }}>Product details</Typography>
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>Key info to describe and sell your product.</Typography>
            </Box>
            <Chip label={`Status: ${STATUS_LABEL[status]}`} size="small" sx={{ fontWeight: 600, bgcolor: status === "ACTIVE" ? "#E6F4EC" : "#F4ECE2", color: status === "ACTIVE" ? "#1F7A4D" : BROWN }} />
          </Stack>

          <Box role="tablist" aria-label="Product details" sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", p: 0.5, mb: 3, bgcolor: "#F4ECE2", borderRadius: 3 }}>
            {(["general", "advanced"] as const).map((t) => (
              <Box
                key={t}
                component="button"
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                sx={{
                  border: 0, font: "inherit", fontWeight: 600, fontSize: 14, py: 1.1, borderRadius: 2.5, cursor: "pointer",
                  bgcolor: tab === t ? "#fff" : "transparent", color: tab === t ? "text.primary" : "text.secondary",
                  boxShadow: tab === t ? "0 1px 3px rgba(36,26,19,0.12)" : "none",
                  "&:focus-visible": { outline: `2px solid ${BROWN}`, outlineOffset: 2 },
                }}
              >
                {t === "general" ? "General" : "Sizes, colours & stock"}
              </Box>
            ))}
          </Box>

          {tab === "general" ? (
            <Stack spacing={2.5} role="tabpanel">
              <Box>
                <Label required>Product name</Label>
                <TextField fullWidth value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Himalaya Base Camp Tee" slotProps={{ htmlInput: { "aria-label": "Product name" } }} />
              </Box>
              <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                <Box>
                  <Label required>Status</Label>
                  <TextField select fullWidth value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)} slotProps={{ htmlInput: { "aria-label": "Status" } }}>
                    <MenuItem value="ACTIVE">Active (can be sold)</MenuItem>
                    <MenuItem value="DRAFT">Draft (not for sale yet)</MenuItem>
                    <MenuItem value="ARCHIVED">Archived (kept, not sold)</MenuItem>
                  </TextField>
                </Box>
                <Box>
                  <Label required>Brand</Label>
                  <TextField fullWidth value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Nomadica" slotProps={{ htmlInput: { "aria-label": "Brand" } }} />
                </Box>
              </Box>
              <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                <Box>
                  <Label>Category</Label>
                  <Autocomplete
                    freeSolo
                    options={PRODUCT_TYPES}
                    value={productType}
                    onInputChange={(_, v) => setProductType(v)}
                    renderInput={(params) => <TextField {...params} placeholder="Choose or type a category" slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Category" } }} />}
                  />
                </Box>
                <Box>
                  <Label>Tags</Label>
                  <Autocomplete
                    multiple
                    freeSolo
                    options={[]}
                    value={tags}
                    onChange={(_, v) => setTags([...new Set(v.map((t) => String(t).trim()).filter(Boolean))])}
                    renderInput={(params) => <TextField {...params} placeholder={tags.length ? "" : "Type and press Enter"} slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Tags" } }} />}
                  />
                </Box>
              </Box>
              <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                <Box>
                  <Label required>Price</Label>
                  <TextField
                    fullWidth
                    value={price}
                    onChange={(e) => setAllPrice(e.target.value)}
                    placeholder={samePrice ? "e.g. 799" : "Different for each size"}
                    slotProps={{ input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> }, htmlInput: { "aria-label": "Price", inputMode: "decimal" } }}
                    helperText={samePrice ? "Same for every size and colour" : "Sizes have different prices: typing here sets one price for all"}
                  />
                </Box>
                <Box>
                  <Label>Discount</Label>
                  <TextField
                    fullWidth
                    value={discount}
                    onChange={(e) => setAllDiscount(e.target.value.replace(/[^\d]/g, "").slice(0, 2))}
                    placeholder="e.g. 15"
                    slotProps={{ input: { endAdornment: <InputAdornment position="end"><Percent size={16} aria-hidden="true" /></InputAdornment> }, htmlInput: { "aria-label": "Discount percent", inputMode: "numeric" } }}
                    helperText={compareAt && price ? `Customers see ₹${Number(compareAt).toLocaleString("en-IN")} crossed out` : "Leave empty when not on sale"}
                  />
                </Box>
              </Box>
              <Box>
                <Label>Description</Label>
                <TextField fullWidth multiline minRows={6} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Write a short description: fabric, fit, print and what makes it special." slotProps={{ htmlInput: { "aria-label": "Description" } }} />
              </Box>
            </Stack>
          ) : (
            <Stack spacing={2.5} role="tabpanel">
              <Section title="Sizes available" help={pod ? undefined : colours.length ? "Tap every size this product comes in. If a colour doesn’t have one of them, untick it under that colour." : "Tap every size this product comes in."}>
                {pod ? <Typography>{sizes.join(", ") || "One size"}</Typography> : <SizePicker values={sizes} onChange={(v) => setValues(isSizeOption, "Size", v)} />}
              </Section>

              <Section title="Size chart" help="Customers open it from “Size guide” next to the sizes.">
                <TextField select fullWidth size="small" value={chart ? chartId : ""} onChange={(e) => setSizeChart(e.target.value)} slotProps={{ select: { displayEmpty: true }, htmlInput: { "aria-label": "Size chart" } }}>
                  <MenuItem value="">No size chart</MenuItem>
                  {charts.map((c) => <MenuItem key={c.id} value={c.id}>{c.title}</MenuItem>)}
                </TextField>
                {chartMissing.length > 0 && <Alert severity="info" sx={{ mt: 1 }}>This chart has no measurements for {chartMissing.join(", ")}.</Alert>}
                <Button component={Link} href="/admin/size-charts" size="small" sx={{ mt: 0.5 }}>Add or edit size charts</Button>
              </Section>

              <Section title="Colours" help="Add each colour, choose its photos and tick the sizes it comes in. Click the circle to change the shade. “Only … left” shows a message for that colour; it doesn’t go down by itself when you sell one.">
                <ColourPicker
                  colours={colours}
                  images={images}
                  locked={pod}
                  sizes={sizes}
                  sizesOf={sizesOf}
                  onSize={(colour, size, on) => changeRows(options, setColourSize(options, rows, at, size, colour, on))}
                  onAdd={addColours}
                  onRemove={removeColour}
                  onChange={setColour}
                  onPhotos={setImages}
                />
              </Section>

              {others.map((o) =>
                pod ? (
                  <Section key={o.name} title={o.name}><Typography>{o.values.join(", ")}</Typography></Section>
                ) : (
                  <OtherOption
                    key={o.name}
                    option={o}
                    onChange={(values) => changeOptions(options.map((x) => (x === o ? { ...x, values } : x)))}
                    onRemove={() => changeOptions(options.filter((x) => x !== o))}
                  />
                ),
              )}

              {/* With colours, each colour has its own number (in its box above). */}
              {colours.length === 0 && (
              <Section title="Limited quantity" help="Shows a message like “Only 3 left” on the website. Leave it empty for no message.">
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                  <TextField
                    size="small"
                    value={limited}
                    onChange={(e) => setLimited(limitedDigits(e.target.value))}
                    placeholder="e.g. 3"
                    slotProps={{ htmlInput: { "aria-label": "Limited quantity", inputMode: "numeric" } }}
                    sx={{ width: 110 }}
                  />
                  {Number(limited) >= 1 && <Typography sx={{ fontSize: 14 }}>Customers see: <Box component="strong" sx={{ color: "#9A3412" }}>{limitedText(Number(limited))}</Box></Typography>}
                </Stack>
                <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 0.75 }}>This number doesn’t go down by itself when you sell one. Change it here when needed.</Typography>
              </Section>
              )}

              <Section title="Price and stock" help="Compare-at is the old price shown crossed out. Stock is how many you really have, at the store’s main location.">
                <VariantsTable rows={rows} optionNames={options.map((o) => o.name)} lockSku={pod} onChange={setRows} />
              </Section>
            </Stack>
          )}
        </Paper>
      </Box>

      <Snackbar open={!!toast} autoHideDuration={6000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? <Alert severity={toast.kind} onClose={() => setToast(null)} variant="filled" role="status">{toast.text}</Alert> : undefined}
      </Snackbar>

      {product && (
        <Dialog open={deleting} onClose={() => setDeleting(false)} fullWidth maxWidth="xs">
          <DialogTitle>Delete “{product.title}”?</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>
              This deletes the product from Shopify, with its sizes and stock, and can&apos;t be undone. To stop selling it for now, set Status to Archived instead. Type its name to confirm.
            </DialogContentText>
            <TextField fullWidth label="Product name" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
            {deleteError && <Alert severity="error" sx={{ mt: 2 }}>{deleteError}</Alert>}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleting(false)}>Cancel</Button>
            <Button color="error" variant="contained" disabled={pending || typed.trim() !== product.title.trim()} onClick={confirmDelete}>{pending ? "Deleting…" : "Delete"}</Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}

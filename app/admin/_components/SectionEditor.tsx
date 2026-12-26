"use client";
import { useRef, useState, useTransition } from "react";
import { useEditorGuard } from "./useEditorGuard";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FREE_SHIPPING_TOKEN, rowLimit, spotsFor, NEW_SECTION_DATA, SECTION_INFO, TICKER_ICONS, checkSection, type ProductLayout, type SectionData, type SectionType } from "@/lib/content/sections";
import { deleteSection, saveSection } from "../actions";
import { collectionInSlot, useCollectionOptions } from "./useCollectionOptions";
import { LayoutChooser, ProductPicker, SpotsChooser } from "./ProductSectionFields";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, List, ListItem, ListItemText, Paper, Snackbar, Stack, Tooltip, Typography } from "@mui/material";
import { ArrowDown, ArrowLeft, ArrowUp, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { ImageField, LinkField, Repeater, Row, SelectField, TextField, useImageUpload } from "./fields";

const ALT_HELP = "Describe the picture for people who can't see it, e.g. “Three T-shirts at a riverside campsite”.";

type HeroSlide = SectionData<"hero_slider">["slides"][number];
const MAX_SLIDES = 8;

/** A click-to-upload box that shows the picture at the shape it's used on the site. */
function UploadTile({ label, value, onChange, ratio, hint, optional }: {
  label: string; value: string; onChange: (v: string) => void; ratio: string; hint: string; optional?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { upload, busy, status, accept } = useImageUpload(onChange);
  return (
    <Box>
      <Typography component="p" sx={{ fontWeight: 600, fontSize: 14, mb: 0.75 }}>
        {label}{!optional && <Box component="span" sx={{ color: "error.main" }}> *</Box>}
      </Typography>
      <input ref={input} type="file" accept={accept} hidden aria-label={`Upload ${label}`} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
      <Box
        component="button"
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={value ? `Replace ${label}` : `Upload ${label}`}
        sx={{
          position: "relative", display: "grid", width: "100%", minWidth: 0, aspectRatio: ratio, p: 0, borderRadius: "12px", overflow: "hidden", cursor: "pointer", font: "inherit",
          border: value ? "1px solid #EFE7DD" : "2px dashed #D9CBBB", bgcolor: "#FBF7F2", color: "#6B4E37", placeItems: "center",
          "&:hover .tile-hover": { opacity: 1 }, "&:focus-visible": { outline: "2px solid #6B4E37", outlineOffset: 2 },
        }}
      >
        {value ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            <Box className="tile-hover" sx={{ position: "absolute", inset: 0, bgcolor: "rgba(36,26,19,0.45)", color: "#fff", display: "grid", placeItems: "center", opacity: 0, transition: "opacity .15s", fontWeight: 600, fontSize: 14 }}>
              {busy ? "Uploading…" : "Click to replace"}
            </Box>
          </>
        ) : (
          <Stack sx={{ alignItems: "center", gap: 0.5, px: 1 }}>
            <ImagePlus size={22} aria-hidden="true" />
            <Typography sx={{ fontWeight: 600, fontSize: 13 }}>{busy ? "Uploading…" : "Upload"}</Typography>
          </Stack>
        )}
      </Box>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mt: 0.5, minHeight: 28 }}>
        <Typography sx={{ fontSize: 12, color: status && !busy ? "error.main" : "text.secondary" }} role={status ? "status" : undefined}>{status && !busy ? status : hint}</Typography>
        {value && optional && <Button size="small" color="error" onClick={() => onChange("")} sx={{ minWidth: 0 }}>Remove</Button>}
      </Stack>
    </Box>
  );
}

/** Hero slideshow on one screen: slide thumbnails on the left, the chosen slide's details on the right. */
function HeroForm({ d, set }: { d: SectionData<"hero_slider">; set: (d: SectionData<"hero_slider">) => void }) {
  const slides = d.slides;
  const [picked, setPicked] = useState(0);
  const current = Math.min(picked, slides.length - 1);
  const s = slides[current];

  const change = (next: HeroSlide[], select?: number) => {
    set({ ...d, slides: next });
    if (select !== undefined) setPicked(select);
  };
  const up = (patch: Partial<HeroSlide>) => change(slides.map((x, i) => (i === current ? { ...x, ...patch } : x)));
  const move = (by: number) => {
    const next = [...slides];
    const [it] = next.splice(current, 1);
    next.splice(current + by, 0, it);
    change(next, current + by);
  };
  const add = () => change([...slides, { image: "", mobileImage: "", alt: "", title: "", href: "/shop" }], slides.length);
  const remove = () => change(slides.filter((_, i) => i !== current), Math.max(0, current - 1));

  return (
    <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "200px minmax(0,1fr)" }, alignItems: "start" }}>
      {/* Slide strip */}
      <Box>
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "baseline", mb: 1 }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 15 }}>Slides</Typography>
          <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{slides.length} of {MAX_SLIDES}</Typography>
        </Stack>
        <Box role="tablist" aria-label="Slides" sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(auto-fill, minmax(120px, 1fr))", md: "minmax(0,1fr)" } }}>
          {slides.map((x, i) => {
            const on = i === current;
            return (
              <Box
                key={i}
                component="button"
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`Slide ${i + 1}${x.title ? `: ${x.title}` : ""}${x.image ? "" : " (needs an image)"}`}
                onClick={() => setPicked(i)}
                sx={{
                  display: "block", width: "100%", minWidth: 0, position: "relative", p: 0.5, borderRadius: "12px", cursor: "pointer", font: "inherit", textAlign: "left", bgcolor: on ? "#F4ECE2" : "#fff",
                  border: "2px solid", borderColor: on ? "#6B4E37" : "#EFE7DD", "&:hover": { borderColor: on ? "#6B4E37" : "#D9CBBB" },
                  "&:focus-visible": { outline: "2px solid #6B4E37", outlineOffset: 2 },
                }}
              >
                <Box sx={{ position: "relative", width: "100%", aspectRatio: "2000 / 695", borderRadius: "8px", overflow: "hidden", bgcolor: "#FBF7F2", display: "grid", placeItems: "center", color: "#B9A48F" }}>
                  {x.image
                    ? // eslint-disable-next-line @next/next/no-img-element
                      <img src={x.image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                    : <ImagePlus size={18} aria-hidden="true" />}
                  <Box sx={{ position: "absolute", top: 4, left: 4, minWidth: 20, height: 20, px: 0.5, borderRadius: 999, bgcolor: on ? "#241A13" : "rgba(36,26,19,0.7)", color: "#fff", fontSize: 11, fontWeight: 700, display: "grid", placeItems: "center" }}>{i + 1}</Box>
                  {!x.image && <Box sx={{ position: "absolute", top: 6, right: 6, width: 8, height: 8, borderRadius: "50%", bgcolor: "error.main" }} />}
                </Box>
                <Typography sx={{ fontSize: 12, fontWeight: 600, px: 0.5, pt: 0.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: x.title ? "text.primary" : "text.secondary" }}>
                  {x.title || (x.image ? "No title" : "Needs an image")}
                </Typography>
              </Box>
            );
          })}
          {slides.length < MAX_SLIDES && (
            <Box
              component="button"
              type="button"
              onClick={add}
              sx={{
                border: "2px dashed #D9CBBB", borderRadius: "12px", bgcolor: "transparent", color: "#6B4E37", cursor: "pointer", font: "inherit", fontWeight: 600, fontSize: 13,
                minHeight: 56, display: "flex", alignItems: "center", justifyContent: "center", gap: 0.75, "&:hover": { bgcolor: "#FBF7F2" },
                "&:focus-visible": { outline: "2px solid #6B4E37", outlineOffset: 2 },
              }}
            >
              <Plus size={16} aria-hidden="true" /> Add slide
            </Box>
          )}
        </Box>
      </Box>

      {/* Chosen slide */}
      <Box role="tabpanel" aria-label={`Slide ${current + 1}`} sx={{ border: "1px solid #EFE7DD", borderRadius: "16px", p: { xs: 2, sm: 2.5 }, bgcolor: "#FFFDFA" }}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 2, gap: 1, flexWrap: "wrap" }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17 }}>Slide {current + 1}</Typography>
          <Stack direction="row" sx={{ alignItems: "center" }}>
            <Tooltip title="Move earlier"><span><IconButton size="small" aria-label={`Move slide ${current + 1} earlier`} disabled={current === 0} onClick={() => move(-1)}><ArrowUp size={17} /></IconButton></span></Tooltip>
            <Tooltip title="Move later"><span><IconButton size="small" aria-label={`Move slide ${current + 1} later`} disabled={current === slides.length - 1} onClick={() => move(1)}><ArrowDown size={17} /></IconButton></span></Tooltip>
            <Button size="small" color="error" startIcon={<Trash2 size={15} aria-hidden="true" />} disabled={slides.length <= 1} onClick={remove} sx={{ ml: 0.5 }}>Remove slide</Button>
          </Stack>
        </Stack>
        <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0,1fr)", lg: "minmax(0,1.25fr) minmax(0,1fr)" }, alignItems: "start" }}>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "minmax(0,1fr) 96px", alignItems: "start" }}>
            <UploadTile key={`desk-${current}`} label="Computer image" value={s.image} onChange={(image) => up({ image })} ratio="2000 / 695" hint="Wide, about 2000 × 695 px" />
            <UploadTile key={`phone-${current}`} label="Phone" optional value={s.mobileImage ?? ""} onChange={(mobileImage) => up({ mobileImage })} ratio="4 / 5" hint="1080 × 1350" />
          </Box>
          <Stack spacing={2}>
            <TextField label="Slide title" value={s.title} onChange={(title) => up({ title })} help="Not printed on the image." />
            <TextField label="Link" value={s.href} onChange={(href) => up({ href })} placeholder="/shop" help="A page on this site, like /shop, or a full https:// link." />
            <TextField label="Picture description" value={s.alt} onChange={(alt) => up({ alt })} help="For people who can't see the picture." />
          </Stack>
        </Box>
        <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 1.5 }}>Phone images are optional: add one for every slide or none.</Typography>
      </Box>
    </Box>
  );
}

function BannerForm({ d, set }: { d: SectionData<"image_banner">; set: (d: SectionData<"image_banner">) => void }) {
  return (
    <>
      <ImageField label="Image (computer)" value={d.image} onChange={(image) => set({ ...d, image })} />
      <ImageField label="Image (phone)" optional value={d.mobileImage ?? ""} onChange={(mobileImage) => set({ ...d, mobileImage })} help="Optional. A tall crop, about 1080 × 1350." />
      <Row>
        <TextField label="Banner title" required value={d.label} onChange={(label) => set({ ...d, label })} help="What the banner says or where it goes, e.g. “Shop the beach collection”." />
        <LinkField value={d.href} onChange={(href) => set({ ...d, href })} />
      </Row>
      <TextField label="Picture description" value={d.alt} onChange={(alt) => set({ ...d, alt })} help={`${ALT_HELP} Leave empty if the banner title already says it.`} />
      <SelectField
        label="Shape"
        value={d.aspect}
        onChange={(aspect) => set({ ...d, aspect })}
        options={[
          { value: "wide", label: "Tall (2000 × 923)" },
          { value: "hero", label: "Wide (2000 × 695)" },
          { value: "strip", label: "Strip (1536 × 454)" },
        ]}
        help="Upload an image in the same proportions so nothing important is cropped."
      />
    </>
  );
}

function GridForm({ d, set }: { d: SectionData<"image_grid">; set: (d: SectionData<"image_grid">) => void }) {
  return (
    <>
      <TextField label="Heading" value={d.title} onChange={(title) => set({ ...d, title })} help="Optional, shown above the images." />
      <Repeater
        label="Image"
        items={d.tiles}
        min={2}
        max={4}
        make={() => ({ image: "", alt: "", caption: "", href: "/shop" })}
        onChange={(tiles) => set({ ...d, tiles })}
        render={(t, up) => (
          <>
            <ImageField label="Image" value={t.image} onChange={(image) => up({ image })} help="Portrait, about 1080 × 1350." />
            <TextField label="Picture description" value={t.alt} onChange={(alt) => up({ alt })} help={ALT_HELP} />
            <Row>
              <TextField label="Caption" value={t.caption} onChange={(caption) => up({ caption })} help="Optional, shown under the image." />
              <LinkField value={t.href} onChange={(href) => up({ href })} />
            </Row>
          </>
        )}
      />
    </>
  );
}

function CollectionsForm({ d, set }: { d: SectionData<"collections_grid">; set: (d: SectionData<"collections_grid">) => void }) {
  const collections = useCollectionOptions();
  const handles = d.handles ?? [];
  const titleOf = (h: string) => collections.find((c) => c.handle === h)?.title ?? h;
  const move = (i: number, by: number) => {
    const next = [...handles];
    const [it] = next.splice(i, 1);
    next.splice(i + by, 0, it);
    set({ ...d, handles: next });
  };
  const available = collections.filter((c) => !handles.includes(c.handle));
  return (
    <>
      <TextField label="Heading" value={d.title ?? ""} onChange={(title) => set({ ...d, title })} placeholder="Discover by Collections" help="Leave empty for “Discover by Collections”." />
      <ImageField label="Background image" optional value={d.backgroundImage ?? ""} onChange={(backgroundImage) => set({ ...d, backgroundImage })} help="Leave empty for the world map. A light, calm photo works best behind the cards." />
      <Box>
        <Typography sx={{ fontWeight: 600, fontSize: 14, mb: 0.5 }}>Collections to show</Typography>
        <Typography color="text.secondary" sx={{ fontSize: 13, mb: 1.5 }}>
          {handles.length
            ? "Shown in this order. Add and edit collections themselves on the Collections page."
            : "None chosen: every collection shows, in the usual order. Choose some to pick which ones and their order."}
        </Typography>
        {handles.length > 0 && (
          <Paper variant="outlined" sx={{ mb: 1.5 }}>
            <List dense disablePadding>
              {handles.map((h, i) => (
                <ListItem
                  key={h}
                  divider
                  secondaryAction={
                    <Stack direction="row">
                      <Tooltip title="Move up"><span><IconButton aria-label={`Move ${titleOf(h)} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={18} /></IconButton></span></Tooltip>
                      <Tooltip title="Move down"><span><IconButton aria-label={`Move ${titleOf(h)} down`} disabled={i === handles.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></IconButton></span></Tooltip>
                      <Tooltip title="Remove"><IconButton aria-label={`Remove ${titleOf(h)}`} onClick={() => set({ ...d, handles: handles.filter((x) => x !== h) })}><X size={18} /></IconButton></Tooltip>
                    </Stack>
                  }
                >
                  <ListItemText primary={`${i + 1}. ${titleOf(h)}`} sx={{ pr: 16 }} />
                </ListItem>
              ))}
            </List>
          </Paper>
        )}
        {available.length > 0 && handles.length < 20 && (
          <SelectField
            label="Add a collection"
            value=""
            onChange={(h) => h && set({ ...d, handles: [...handles, h] })}
            options={[{ value: "", label: "Choose a collection to add" }, ...available.map((c) => ({ value: c.handle, label: c.title }))]}
          />
        )}
        {handles.length > 0 && (
          <Button onClick={() => set({ ...d, handles: [] })} sx={{ mt: 1 }}>Show all collections instead</Button>
        )}
      </Box>
    </>
  );
}

function ProductRowForm({ d, set, collectionOrder }: { d: SectionData<"product_row">; set: (d: SectionData<"product_row">) => void; collectionOrder: string[] }) {
  const collections = useCollectionOptions();
  const picked = d.source === "picked";
  const layout = d.layout ?? "scroll";
  const spots = d.spots ?? spotsFor(layout, d.productIds?.length ?? 0);
  const usesSlot = d.source === "collection" && !d.collectionHandle;
  const slot = d.collectionSlot ?? 0;
  const inSlot = usesSlot ? collectionInSlot(collections, collectionOrder, slot) : undefined;
  const chosen = d.collectionHandle ? collections.find((c) => c.handle === d.collectionHandle) : inSlot;
  // A saved handle that is no longer in the store still shows, so it isn't silently lost.
  const missing = d.collectionHandle && collections.length > 0 && !chosen ? [{ value: d.collectionHandle, label: `${d.collectionHandle} (not found in Shopify)` }] : [];
  return (
    <>
      {/* Older sections follow a Shop page or a collection until the admin chooses products here. */}
      {!picked && (
        <Alert severity="info" action={<Button size="small" color="inherit" sx={{ whiteSpace: "nowrap" }} onClick={() => set({ ...d, source: "picked", productIds: d.productIds ?? [], spots: spotsFor(layout, d.productIds?.length ?? 0) })}>Choose products</Button>}>
          {d.source === "collection"
            ? `This older section fills itself with products from ${chosen ? `“${chosen.title}”` : "a collection"}. Choose the products yourself to decide exactly what it shows.`
            : `This section shows the products selected in Shop → ${d.source === "new" ? "New Arrivals" : "Best Sellers"}. Until some are selected there, it stays hidden on Home. You can also choose products just for this section.`}
        </Alert>
      )}
      <LayoutChooser value={layout} onChange={(l) => set({ ...d, layout: l, ...(picked ? { spots: spotsFor(l, d.productIds?.length || d.spots || 0) } : {}) })} />
      {picked && <SpotsChooser layout={layout} value={spots} onChange={(n) => set({ ...d, spots: n })} />}
      {picked && <ProductPicker ids={d.productIds ?? []} spots={spots} onChange={(productIds) => set({ ...d, productIds })} />}
      {!picked && (
        <SelectField
          label="How many products"
          value={String(rowLimit(d))}
          onChange={(v) => set({ ...d, limit: Number(v) })}
          options={[4, 5, 6, 8, 10, 12, 16].map((n) => ({ value: String(n), label: `${n} products` }))}
          help="The newest, best-selling or first products of the collection, up to this number."
        />
      )}
      {d.source === "collection" && (
        <SelectField
          label="Collection"
          value={d.collectionHandle || ""}
          onChange={(collectionHandle) => set({ ...d, collectionHandle, collectionSlot: collectionHandle ? undefined : d.collectionSlot ?? 0 })}
          options={[
            ...(usesSlot
              ? [{ value: "", label: `Collection no. ${slot + 1} in your collection order${inSlot ? ` (currently ${inSlot.title})` : ""}` }]
              : [{ value: "", label: "Choose a collection" }]),
            ...missing,
            ...collections.map((c) => ({ value: c.handle, label: c.title })),
          ]}
          help={usesSlot
            ? "Follows the collection order in Website details. Pick a collection to fix it to that one."
            : "Add and edit collections on the Collections page."}
        />
      )}
      <TextField
        label="Title"
        value={d.title ?? ""}
        onChange={(title) => set({ ...d, title })}
        placeholder={d.source === "collection" ? chosen?.title : d.source === "new" ? "New Arrivals" : d.source === "best" ? "Bestsellers" : "e.g. Editor’s picks"}
        help={d.source === "collection"
          ? `Leave empty to use the collection's name${chosen ? ` (“${chosen.title}”)` : ""}.`
          : d.source === "picked"
            ? "The heading above the products. Leave empty for no heading."
            : "Leave empty for the usual title."}
      />
      <SelectField
        label="Background"
        value={d.background}
        onChange={(background) => set({ ...d, background })}
        options={[
          { value: "sand", label: "Light sand" },
          { value: "white", label: "White" },
          { value: "image", label: "Image" },
        ]}
      />
      {d.background === "image" && (
        <ImageField label="Background image" value={d.backgroundImage ?? ""} onChange={(backgroundImage) => set({ ...d, backgroundImage })} />
      )}
    </>
  );
}

function TextForm({ d, set }: { d: SectionData<"text_block">; set: (d: SectionData<"text_block">) => void }) {
  return (
    <>
      <TextField label="Heading" required value={d.heading} onChange={(heading) => set({ ...d, heading })} />
      <TextField label="Text" multiline value={d.body} onChange={(body) => set({ ...d, body })} help="Leave an empty line between paragraphs." />
      <Row>
        <TextField label="Button text" value={d.buttonText} onChange={(buttonText) => set({ ...d, buttonText })} help="Optional. Leave empty for no button." />
        <LinkField label="Button link" value={d.buttonHref} onChange={(buttonHref) => set({ ...d, buttonHref })} />
      </Row>
      <SelectField label="Alignment" value={d.align} onChange={(align) => set({ ...d, align })} options={[{ value: "center", label: "Centre" }, { value: "left", label: "Left" }]} />
    </>
  );
}

function VideoForm({ d, set }: { d: SectionData<"video_row">; set: (d: SectionData<"video_row">) => void }) {
  return (
    <>
      <TextField label="Heading" required value={d.title} onChange={(title) => set({ ...d, title })} />
      <Repeater
        label="Video"
        items={d.videos}
        max={8}
        make={() => ({ url: "", title: "" })}
        onChange={(videos) => set({ ...d, videos })}
        render={(v, up) => (
          <Row>
            <TextField label="YouTube link" value={v.url} onChange={(url) => up({ url })} placeholder="https://youtube.com/shorts/…" help="A video, Short or youtu.be link." />
            <TextField label="Caption" value={v.title} onChange={(title) => up({ title })} help="Optional." />
          </Row>
        )}
      />
    </>
  );
}

const ICON_LABELS: Record<(typeof TICKER_ICONS)[number], string> = {
  none: "No icon",
  shirt: "T-shirt",
  truck: "Delivery truck",
  compass: "Compass",
};

function TickerForm({ d, set }: { d: SectionData<"ticker">; set: (d: SectionData<"ticker">) => void }) {
  return (
    <>
      <Typography color="text.secondary" sx={{ fontSize: 14 }}>
        Short lines that scroll across the strip, 2 to 8 of them. Type {FREE_SHIPPING_TOKEN} to show the free-shipping amount
        from Website details, so it stays right when you change it.
      </Typography>
      <Repeater
        label="Highlight"
        items={d.items}
        min={2}
        max={8}
        make={() => ({ icon: "none" as const, text: "" })}
        onChange={(items) => set({ ...d, items })}
        render={(it, up) => (
          <Row>
            <TextField label="Text" required value={it.text} onChange={(text) => up({ text })} help={`${it.text.length}/60 characters`} />
            <SelectField label="Icon" value={it.icon} onChange={(icon) => up({ icon })} options={TICKER_ICONS.map((v) => ({ value: v, label: ICON_LABELS[v] }))} />
          </Row>
        )}
      />
    </>
  );
}

const toParagraphs = (v: string) => v.split(/\n\s*\n/);

function AboutForm({ d, set }: { d: SectionData<"about">; set: (d: SectionData<"about">) => void }) {
  return (
    <>
      <TextField label="Heading" required value={d.heading} onChange={(heading) => set({ ...d, heading })} />
      <TextField
        label="Text"
        multiline
        value={d.paragraphs.join("\n\n")}
        onChange={(v) => set({ ...d, paragraphs: toParagraphs(v) })}
        help="Leave an empty line between paragraphs (up to 4)."
      />
      <Row>
        <TextField label="Words to link" value={d.linkText} onChange={(linkText) => set({ ...d, linkText })} help="Optional. Words from the text above that become a link." />
        <LinkField label="Where those words link to" value={d.linkHref} onChange={(linkHref) => set({ ...d, linkHref })} />
      </Row>
      <Repeater
        label="Key point"
        items={d.features}
        min={0}
        max={4}
        make={() => ({ title: "", text: "" })}
        onChange={(features) => set({ ...d, features })}
        render={(f, up) => (
          <Row>
            <TextField label="Title" required value={f.title} onChange={(title) => up({ title })} />
            <TextField label="Text" value={f.text} onChange={(text) => up({ text })} />
          </Row>
        )}
      />
      <ImageField label="Image" value={d.image} onChange={(image) => set({ ...d, image })} help="Shown beside the text. Landscape or square works best." />
      <TextField label="Picture description" value={d.imageAlt} onChange={(imageAlt) => set({ ...d, imageAlt })} help={`${ALT_HELP} Leave empty if it is only decoration.`} />
      <Row>
        <TextField label="Button text" value={d.buttonText} onChange={(buttonText) => set({ ...d, buttonText })} help="Shown in capitals. Leave empty for no button." />
        <LinkField label="Button link" value={d.buttonHref} onChange={(buttonHref) => set({ ...d, buttonHref })} />
      </Row>
    </>
  );
}

function JourneyForm({ d, set }: { d: SectionData<"journey_banner">; set: (d: SectionData<"journey_banner">) => void }) {
  return (
    <>
      <ImageField label="Background image" value={d.image} onChange={(image) => set({ ...d, image })} help="Wide, about 2000 × 800 px. It is darkened slightly so the white text stays readable." />
      <TextField label="Picture description" value={d.imageAlt} onChange={(imageAlt) => set({ ...d, imageAlt })} help={`${ALT_HELP} Leave empty if it is only decoration.`} />
      <TextField label="Heading" required value={d.heading} onChange={(heading) => set({ ...d, heading })} />
      <TextField label="Text" value={d.text} onChange={(text) => set({ ...d, text })} help="Optional, one short line under the heading." />
      <Row>
        <TextField label="Button text" value={d.buttonText} onChange={(buttonText) => set({ ...d, buttonText })} help="Shown in capitals. Leave empty for no button." />
        <LinkField label="Button link" value={d.buttonHref} onChange={(buttonHref) => set({ ...d, buttonHref })} />
      </Row>
    </>
  );
}

/** The editor's starting data: the saved row over the template, so rows from older versions get every field. */
function startingData(type: SectionType, saved: unknown): SectionData {
  const base = structuredClone(NEW_SECTION_DATA[type]) as Record<string, unknown>;
  const row = saved && typeof saved === "object" && !Array.isArray(saved) ? (saved as Record<string, unknown>) : {};
  // Product rows saved before layouts existed are scroll rows: keep them that way, rather than
  // taking the new-section default (grid) and changing the website on the next save.
  if (type === "product_row" && Object.keys(row).length > 0 && !("layout" in row)) base.layout = "scroll";
  // Hand-picked rows saved before spots existed: the size that fits what is already there.
  if (type === "product_row" && row.source === "picked" && !row.spots) {
    base.spots = spotsFor((row.layout ?? base.layout) as ProductLayout, Array.isArray(row.productIds) ? row.productIds.length : 0);
  }
  return { ...base, ...row } as SectionData;
}

export function SectionEditor({ id, type, initialData, initialActive, collectionOrder }: {
  id: string; type: SectionType; initialData: unknown; initialActive: boolean; collectionOrder: string[];
}) {
  const router = useRouter();
  const [data, setData] = useState<SectionData>(() => startingData(type, initialData));
  const [active, setActive] = useState(initialActive);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const info = SECTION_INFO[type];
  const guard = useEditorGuard(data);
  const [removing, setRemoving] = useState(false);

  /** Save = on the website, complete. Draft = kept for later, off the website, may be unfinished. */
  function save(onWebsite: boolean) {
    // Check before sending so staff see what's missing straight away.
    const check = checkSection(type, data, onWebsite);
    if (!check.ok) return setMessage({ kind: "err", text: onWebsite ? `${check.error} Or save it as a draft and finish later.` : check.error });
    startTransition(() => guard.once(async () => {
      const r = await saveSection(id, data, onWebsite);
      if (r.ok) {
        guard.markSaved(data);
        setActive(onWebsite);
        setMessage({ kind: "ok", text: r.message ?? "Saved." });
        router.refresh();
      } else setMessage({ kind: "err", text: r.error });
    }));
  }

  function remove() {
    startTransition(() => guard.once(async () => {
      const r = await deleteSection(id);
      setRemoving(false);
      if (!r.ok) return setMessage({ kind: "err", text: r.error });
      router.replace("/admin/home-page");
      router.refresh();
    }));
  }

  // `data` always has the shape of `type` (see startingData), so each form gets its own type.
  const forms: Partial<Record<SectionType, React.ReactNode>> = {
    hero_slider: <HeroForm d={data as SectionData<"hero_slider">} set={setData} />,
    image_banner: <BannerForm d={data as SectionData<"image_banner">} set={setData} />,
    image_grid: <GridForm d={data as SectionData<"image_grid">} set={setData} />,
    product_row: <ProductRowForm d={data as SectionData<"product_row">} set={setData} collectionOrder={collectionOrder} />,
    collections_grid: <CollectionsForm d={data as SectionData<"collections_grid">} set={setData} />,
    text_block: <TextForm d={data as SectionData<"text_block">} set={setData} />,
    video_row: <VideoForm d={data as SectionData<"video_row">} set={setData} />,
    ticker: <TickerForm d={data as SectionData<"ticker">} set={setData} />,
    about: <AboutForm d={data as SectionData<"about">} set={setData} />,
    journey_banner: <JourneyForm d={data as SectionData<"journey_banner">} set={setData} />,
  };

  return (
    <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); save(true); }} noValidate>
      {/* Header bar: back, name, state and the three choices (remove, draft, save). */}
      <Paper sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Tooltip title="Back to Home">
          <IconButton component={Link} href="/admin/home-page" aria-label="Back to Home sections" sx={{ border: "1px solid #EAE2D7", borderRadius: "12px" }}>
            <ArrowLeft size={18} />
          </IconButton>
        </Tooltip>
        <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
          <Typography component="h1" sx={{ fontWeight: 700, fontSize: 20, lineHeight: 1.3, fontFamily: "'Playfair Display', serif" }}>{info.label}</Typography>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{info.help}</Typography>
        </Box>
        <Chip size="small" label={active ? "On website" : "Draft"} sx={{ fontWeight: 600, bgcolor: active ? "#E6F4EC" : "#F1EFEC", color: active ? "#1F7A4D" : "#3F3530" }} />
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
          <Button type="button" color="error" disabled={pending} onClick={() => setRemoving(true)}>Remove</Button>
          <Tooltip title={active ? "Takes it off the website and keeps your work" : "Keeps your work without showing it"}>
            <span><Button type="button" variant="outlined" disabled={pending} onClick={() => save(false)}>Save as draft</Button></span>
          </Tooltip>
          <Tooltip title="Saves and shows it on the website">
            <span>
              <Button type="submit" variant="contained" disabled={pending} sx={{ bgcolor: "#241A13", "&:hover": { bgcolor: "#3A2B20" }, px: 3 }}>
                {pending ? "Saving…" : "Save"}
              </Button>
            </span>
          </Tooltip>
        </Stack>
      </Paper>

      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>
          {forms[type] ?? <Typography color="text.secondary">This section has nothing to edit. You can show, hide or move it from the list.</Typography>}
        </Stack>
      </Paper>

      <Dialog open={removing} onClose={() => setRemoving(false)}>
        <DialogTitle>Remove this section?</DialogTitle>
        <DialogContent>
          <DialogContentText>It is deleted from the Home page and can’t be brought back. To keep it for later, save it as a draft instead.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoving(false)}>Keep it</Button>
          <Button color="error" variant="contained" disabled={pending} onClick={remove}>Remove</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!message} autoHideDuration={message?.kind === "err" ? null : 5000} onClose={() => setMessage(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {message ? <Alert severity={message.kind === "ok" ? "success" : "error"} variant="filled" role="status" onClose={() => setMessage(null)}>{message.text}</Alert> : undefined}
      </Snackbar>
    </Box>
  );
}

"use client";
// The "Sizes" and "Colours" parts of the product screen: tap the sizes that are available, add
// colours with a shade, and choose which photos belong to each colour.
import { useState } from "react";
import {
  Autocomplete, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import { Check, ImageIcon, Plus, Trash2 } from "lucide-react";
import type { ProductImage } from "@/lib/content/products";
import { MAX_LIMITED, colourHex, type ProductColour } from "@/lib/products/details";
import { NAMED_SWATCHES } from "@/utils/productGroup";

const BROWN = "#6B4E37";
const STANDARD = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];
const same = (a?: string, b?: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const COLOUR_NAMES = Object.keys(NAMED_SWATCHES).filter((n) => n !== "Gray");

/** Keeps only a whole number from 1 up; "" = no message. */
export const limitedDigits = (text: string) => text.replace(/[^\d]/g, "").replace(/^0+/, "").slice(0, String(MAX_LIMITED).length);

/** Adds what was typed ("Navy, Olive" adds both), leaving out ones already there. */
const typedValues = (text: string, existing: string[]) =>
  text.split(",").map((v) => v.trim()).filter((v, i, all) => v && !existing.some((e) => same(e, v)) && all.findIndex((x) => same(x, v)) === i);

const onEnter = (fn: () => void) => (e: React.KeyboardEvent) => {
  if (e.key !== "Enter") return;
  e.preventDefault(); // Enter adds the value; it must not save the product.
  fn();
};

export function SizePicker({ values, onChange }: { values: string[]; onChange: (values: string[]) => void }) {
  const [text, setText] = useState("");
  const custom = values.filter((v) => !STANDARD.some((s) => same(s, v)));
  const isOn = (s: string) => values.some((v) => same(v, s));
  const toggle = (s: string) => {
    if (isOn(s)) return onChange(values.filter((v) => !same(v, s)));
    // Standard sizes stay in order (S, M, L…); the store's own sizes come after them.
    const next = [...values, s];
    const rank = (v: string) => { const i = STANDARD.findIndex((x) => same(x, v)); return i < 0 ? STANDARD.length : i; };
    onChange(next.sort((a, b) => rank(a) - rank(b)));
  };
  const add = () => {
    const extra = typedValues(text, values);
    if (extra.length) onChange([...values, ...extra]);
    setText("");
  };
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" role="group" aria-label="Sizes available" sx={{ flexWrap: "wrap", gap: 1 }}>
        {[...STANDARD, ...custom].map((s) => {
          const on = isOn(s);
          return (
            <Chip
              key={s}
              label={s}
              clickable
              onClick={() => toggle(s)}
              aria-pressed={on}
              icon={on ? <Check size={14} aria-hidden="true" /> : undefined}
              sx={{ height: 38, minWidth: 48, fontWeight: 600, borderRadius: 2.5, border: "1px solid", borderColor: on ? BROWN : "#D9CBBB", bgcolor: on ? BROWN : "#fff", color: on ? "#fff" : "text.primary", "& .MuiChip-icon": { color: "inherit" }, "&:hover, &.Mui-focusVisible": { bgcolor: on ? "#5A4130" : "#F4ECE2" } }}
            />
          );
        })}
      </Stack>
      <Stack direction="row" spacing={1}>
        <TextField size="small" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onEnter(add)} placeholder="Other size, e.g. 32 or Free size" slotProps={{ htmlInput: { "aria-label": "Other size" } }} sx={{ flex: 1, maxWidth: 280 }} />
        <Button variant="outlined" disabled={!text.trim()} onClick={add} startIcon={<Plus size={16} aria-hidden="true" />}>Add size</Button>
      </Stack>
    </Stack>
  );
}

export function ColourPicker({ colours, images, locked, sizes, sizesOf, onSize, onAdd, onRemove, onChange, onPhotos }: {
  colours: ProductColour[];
  images: ProductImage[];
  /** Print-on-demand: the colours themselves can't change, their shade and photos can. */
  locked: boolean;
  /** Every size of the product; each colour can leave some out. */
  sizes: string[];
  sizesOf: (colour: string) => string[];
  onSize: (colour: string, size: string, on: boolean) => void;
  onAdd: (names: string[]) => void;
  onRemove: (name: string) => void;
  /** A new shade or "Only … left" number. */
  onChange: (name: string, patch: { hex?: string; limited?: number | null }) => void;
  /** Gets every photo, with its colour. */
  onPhotos: (images: ProductImage[]) => void;
}) {
  const [text, setText] = useState("");
  const [choosing, setChoosing] = useState<string | null>(null);
  const add = () => {
    const names = typedValues(text, colours.map((c) => c.name));
    if (names.length) onAdd(names);
    setText("");
  };
  return (
    <Stack spacing={1.5}>
      {colours.map((c) => {
        const own = images.filter((img) => same(img.colour, c.name));
        const has = sizesOf(c.name);
        return (
          <Stack key={c.name} direction="row" sx={{ alignItems: "center", gap: 1.5, flexWrap: "wrap", border: "1px solid #EAE2D7", borderRadius: 3, p: 1.25 }}>
            <Tooltip title="Change the shade">
              <Box
                component="input"
                type="color"
                value={c.hex}
                aria-label={`Shade of ${c.name}`}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(c.name, { hex: e.target.value })}
                sx={{ width: 40, height: 40, p: 0, border: "1px solid rgba(0,0,0,0.2)", borderRadius: "50%", overflow: "hidden", cursor: "pointer", flexShrink: 0, "&::-webkit-color-swatch-wrapper": { p: 0 }, "&::-webkit-color-swatch": { border: 0 }, "&::-moz-color-swatch": { border: 0 } }}
              />
            </Tooltip>
            <Box sx={{ flex: "1 1 90px", minWidth: 0 }}>
              <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{c.name}</Typography>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{own.length === 0 ? "No photos chosen" : `${own.length} photo${own.length === 1 ? "" : "s"}`}</Typography>
            </Box>
            <Stack direction="row" spacing={0.5}>
              {own.slice(0, 3).map((img) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={img.id ?? img.url} src={img.url} alt="" style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 8 }} />
              ))}
            </Stack>
            <Button size="small" variant="outlined" startIcon={<ImageIcon size={16} aria-hidden="true" />} onClick={() => setChoosing(c.name)} aria-label={`Choose photos for ${c.name}`}>Choose photos</Button>
            {!locked && (
              <Tooltip title="Remove colour">
                <IconButton color="error" aria-label={`Remove ${c.name}`} onClick={() => onRemove(c.name)}><Trash2 size={18} /></IconButton>
              </Tooltip>
            )}
            {sizes.length > 0 && (
              <Stack direction="row" role="group" aria-label={`Sizes for ${c.name}`} sx={{ flexBasis: "100%", alignItems: "center", flexWrap: "wrap", gap: 0.75 }}>
                <Typography sx={{ fontSize: 13, color: "text.secondary", mr: 0.5 }}>{locked ? `Sizes: ${has.join(", ")}` : "Sizes:"}</Typography>
                {!locked && sizes.map((s) => {
                  const on = has.some((x) => same(x, s));
                  return (
                    <Chip
                      key={s}
                      label={s}
                      clickable
                      onClick={() => onSize(c.name, s, !on)}
                      aria-pressed={on}
                      aria-label={`${c.name} in ${s}`}
                      icon={on ? <Check size={13} aria-hidden="true" /> : undefined}
                      sx={{ height: 32, minWidth: 40, fontWeight: 600, borderRadius: 2, border: "1px solid", borderColor: on ? BROWN : "#D9CBBB", bgcolor: on ? "#F4ECE2" : "#fff", color: on ? BROWN : "text.secondary", textDecoration: on ? "none" : "line-through", "& .MuiChip-icon": { color: "inherit" }, "&:hover, &.Mui-focusVisible": { bgcolor: "#EADDCD" } }}
                    />
                  );
                })}
              </Stack>
            )}
            <Stack direction="row" component="label" sx={{ flexBasis: "100%", alignItems: "center", gap: 1, fontSize: 13, color: "text.secondary" }}>
              Only
              <TextField
                size="small"
                value={c.limited ?? ""}
                onChange={(e) => { const v = limitedDigits(e.target.value); onChange(c.name, { limited: v ? Number(v) : null }); }}
                placeholder="–"
                slotProps={{ htmlInput: { "aria-label": `Only how many left in ${c.name}`, inputMode: "numeric" } }}
                sx={{ width: 72 }}
              />
              left {c.limited ? "" : "(empty = no message)"}
            </Stack>
          </Stack>
        );
      })}
      {!locked && (
        <Stack direction="row" spacing={1}>
          <Autocomplete
            freeSolo
            size="small"
            options={COLOUR_NAMES.filter((n) => !colours.some((c) => same(c.name, n)))}
            inputValue={text}
            onInputChange={(_, v) => setText(v)}
            value={null}
            sx={{ flex: 1, maxWidth: 280 }}
            renderOption={({ key, ...props }, name) => (
              <Box component="li" key={key} {...props}>
                <Box component="span" sx={{ width: 18, height: 18, borderRadius: "50%", mr: 1.25, border: "1px solid rgba(0,0,0,0.2)", bgcolor: colourHex(name) }} />{name}
              </Box>
            )}
            renderInput={(params) => (
              <TextField {...params} placeholder="Colour name, e.g. White" slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Colour name" } }} />
            )}
            onKeyDown={(e) => { if (e.key === "Enter" && !(e.target as HTMLElement).getAttribute("aria-activedescendant")) onEnter(add)(e); }}
          />
          <Button variant="outlined" disabled={!text.trim()} onClick={add} startIcon={<Plus size={16} aria-hidden="true" />}>Add colour</Button>
        </Stack>
      )}

      <Dialog open={choosing !== null} onClose={() => setChoosing(null)} fullWidth maxWidth="sm">
        <DialogTitle>Photos of {choosing}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {images.length === 0
              ? "Add photos to the product first, then choose them here."
              : `Tick the photos customers see when they choose ${choosing}. Photos without a colour show for every colour.`}
          </DialogContentText>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))" }}>
            {images.map((img, i) => {
              const on = same(img.colour, choosing ?? "");
              return (
                <Box
                  key={img.id ?? img.url}
                  component="button"
                  type="button"
                  aria-pressed={on}
                  aria-label={`Photo ${i + 1}${img.colour && !on ? `, now used for ${img.colour}` : ""}`}
                  onClick={() => onPhotos(images.map((x, j) => (j === i ? { ...x, colour: on ? undefined : choosing ?? undefined } : x)))}
                  sx={{ position: "relative", p: 0, aspectRatio: "1 / 1", borderRadius: 3, overflow: "hidden", cursor: "pointer", border: `3px solid ${on ? BROWN : "transparent"}`, bgcolor: "#F4ECE2", "&:focus-visible": { outline: `2px solid ${BROWN}`, outlineOffset: 2 } }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  {on && <Box sx={{ position: "absolute", top: 6, right: 6, width: 26, height: 26, borderRadius: "50%", bgcolor: BROWN, color: "#fff", display: "grid", placeItems: "center" }}><Check size={16} aria-hidden="true" /></Box>}
                  {img.colour && !on && <Chip size="small" label={img.colour} sx={{ position: "absolute", left: 6, bottom: 6, bgcolor: "#fff", fontWeight: 600 }} />}
                </Box>
              );
            })}
          </Box>
        </DialogContent>
        <DialogActions><Button variant="contained" onClick={() => setChoosing(null)}>Done</Button></DialogActions>
      </Dialog>
    </Stack>
  );
}

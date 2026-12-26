"use client";
// Form fields shared by the admin editors, built on Material UI.
import { useRef, useState } from "react";
import { Box, Button, FormControlLabel, IconButton, MenuItem, Paper, Stack, Switch, TextField as MuiTextField, Tooltip, Typography } from "@mui/material";
import { ArrowDown, ArrowUp, ImageIcon, Trash2 } from "lucide-react";
import { browserSupabase } from "@/lib/content/browser";
import { useDemo } from "./DemoContext";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function TextField({ label, value, onChange, help, multiline, placeholder, required }: {
  label: string; value: string; onChange: (v: string) => void; help?: string; multiline?: boolean; placeholder?: string; required?: boolean;
}) {
  return (
    <MuiTextField
      label={label}
      value={value}
      required={required}
      placeholder={placeholder}
      multiline={multiline}
      minRows={multiline ? 4 : undefined}
      helperText={help}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function LinkField({ label = "Link", value, onChange }: { label?: string; value: string; onChange: (v: string) => void }) {
  return (
    <TextField
      label={label}
      value={value}
      onChange={onChange}
      placeholder="/shop"
      help="A page on this site (like /shop or /collections/beach-vibes) or a full link starting with https://"
    />
  );
}

export function SelectField<T extends string>({ label, value, options, onChange, help }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; help?: string;
}) {
  return (
    <MuiTextField select label={label} value={value} helperText={help} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => <MenuItem key={o.value || "none"} value={o.value}>{o.label}</MenuItem>)}
    </MuiTextField>
  );
}

/**
 * Uploads an image to the site's image storage (or, in local demo mode, to the dev server's
 * memory) and hands back its public URL. Shared by the single image field and the gallery.
 */
export function useImageUpload(onUploaded: (url: string) => void) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const demo = useDemo();

  async function upload(file: File) {
    if (!TYPES.includes(file.type)) return setStatus("Use a JPG, PNG, WebP or GIF image.");
    if (file.size > MAX_BYTES) return setStatus("That image is over 5 MB. Export a smaller version and try again.");
    setBusy(true);
    setStatus("Uploading…");
    if (demo) {
      // Demo mode: the image stays in the local dev server's memory.
      const res = await fetch("/admin/demo-media", { method: "POST", headers: { "Content-Type": file.type }, body: file }).catch(() => null);
      setBusy(false);
      const json = res?.ok ? ((await res.json()) as { url?: string }) : null;
      if (!json?.url) return setStatus("Upload failed. Try again.");
      onUploaded(json.url);
      return setStatus(null);
    }
    const supabase = browserSupabase();
    if (!supabase) {
      setBusy(false);
      return setStatus("Image storage isn't set up.");
    }
    const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(-60) || "image";
    const path = `home/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID().slice(0, 8)}-${safe}`;
    const { error } = await supabase.storage.from("site-media").upload(path, file, { cacheControl: "31536000", contentType: file.type });
    setBusy(false);
    if (error) return setStatus("Upload failed. Check your connection and try again.");
    onUploaded(supabase.storage.from("site-media").getPublicUrl(path).data.publicUrl);
    setStatus(null);
  }

  return { upload, busy, status, accept: TYPES.join(",") };
}

/** Picks an image from the computer, uploads it to the site's image storage and keeps its URL. */
export function ImageField({ label, value, onChange, help, optional, builtIn, fit = "cover" }: {
  label: string; value: string; onChange: (v: string) => void; help?: string; optional?: boolean;
  /** Picture the website uses while nothing is uploaded; shown as the preview. */
  builtIn?: string;
  /** "contain" shows the whole picture (logos); "cover" fills the box. */
  fit?: "cover" | "contain";
}) {
  const input = useRef<HTMLInputElement>(null);
  const { upload, busy, status } = useImageUpload(onChange);

  return (
    <Box>
      <Typography component="p" sx={{ fontWeight: 600, fontSize: 14, mb: 1 }}>{label}{!optional && " *"}</Typography>
      <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
        <Box
          sx={{
            width: 120, height: 80, flexShrink: 0, borderRadius: 1, overflow: "hidden", border: 1, borderColor: "divider",
            bgcolor: "action.hover", display: "grid", placeItems: "center", color: "text.secondary",
          }}
        >
          {value || builtIn
            ? // eslint-disable-next-line @next/next/no-img-element
              <img src={value || builtIn} alt="" style={{ width: "100%", height: "100%", objectFit: fit }} />
            : <ImageIcon size={24} aria-hidden="true" />}
        </Box>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
          <input
            ref={input}
            type="file"
            accept={TYPES.join(",")}
            hidden
            aria-label={label}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
          <Button variant="outlined" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Uploading…" : value || builtIn ? "Replace image" : "Upload image"}
          </Button>
          {value && optional && <Button color="error" onClick={() => onChange("")}>{builtIn ? "Use original" : "Remove"}</Button>}
        </Stack>
      </Stack>
      {status && <Typography role="status" sx={{ fontSize: 14, mt: 1 }} color={busy ? "text.secondary" : "error"}>{status}</Typography>}
      {help && <Typography sx={{ fontSize: 13, mt: 0.5 }} color="text.secondary">{help}</Typography>}
    </Box>
  );
}

/** A list of items the editor can add to, remove from and move up or down. */
export function Repeater<T>({ label, items, onChange, make, max, min = 1, render }: {
  label: string; items: T[]; onChange: (items: T[]) => void; make: () => T; max: number; min?: number;
  render: (item: T, update: (patch: Partial<T>) => void, index: number) => React.ReactNode;
}) {
  const move = (i: number, by: number) => {
    const next = [...items];
    const [it] = next.splice(i, 1);
    next.splice(i + by, 0, it);
    onChange(next);
  };
  return (
    <Stack spacing={2}>
      {items.map((item, i) => (
        <Paper key={i} component="fieldset" sx={{ p: 2, m: 0, borderStyle: "dashed", bgcolor: "#FFFDFA" }}>
          <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 2 }}>
            <Typography component="legend" sx={{ fontWeight: 700, float: "left", p: 0 }}>{label} {i + 1}</Typography>
            <Stack direction="row">
              <Tooltip title="Move up"><span><IconButton aria-label={`Move ${label} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={18} /></IconButton></span></Tooltip>
              <Tooltip title="Move down"><span><IconButton aria-label={`Move ${label} ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></IconButton></span></Tooltip>
              <Tooltip title="Remove"><span><IconButton aria-label={`Remove ${label} ${i + 1}`} color="error" disabled={items.length <= min} onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={18} /></IconButton></span></Tooltip>
            </Stack>
          </Stack>
          <Stack spacing={2} sx={{ clear: "both" }}>
            {render(item, (patch) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it))), i)}
          </Stack>
        </Paper>
      ))}
      {items.length < max && (
        <Box><Button variant="outlined" onClick={() => onChange([...items, make()])}>+ Add {label.toLowerCase()}</Button></Box>
      )}
    </Stack>
  );
}

/** Two fields side by side on wide screens, stacked on phones. */
export function Row({ children }: { children: React.ReactNode }) {
  return <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>{children}</Box>;
}

/** The show/hide switch used on every list: on = shown on the website, off = hidden. */
export function ShowSwitch({ checked, onChange, disabled, name }: { checked: boolean; onChange: () => void; disabled?: boolean; name: string }) {
  return (
    <FormControlLabel
      sx={{ m: 0, mr: 0.5, "& .MuiFormControlLabel-label": { display: { xs: "none", sm: "inline" }, fontSize: 13, fontWeight: 600, color: checked ? "#1F7A4D" : "text.secondary", minWidth: 50 } }}
      control={<Switch size="small" checked={checked} disabled={disabled} onChange={onChange} slotProps={{ input: { "aria-label": `Show ${name} on the website` } }} />}
      label={checked ? "Shown" : "Hidden"}
    />
  );
}

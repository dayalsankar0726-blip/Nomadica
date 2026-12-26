"use client";
// Write / edit a Journal article (a Shopify blog post). Same layout as the product editor:
// a header bar (back, delete, Save draft, Publish), a cover image with Visibility and
// Preview cards on the left, and the article text on the right.
import { useRef, useState, useTransition } from "react";
import { useEditorGuard } from "./useEditorGuard";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert, Autocomplete, Box, Button, Chip, FormControlLabel, IconButton, Paper, Snackbar, Stack, Switch, TextField, Tooltip, Typography,
} from "@mui/material";
import { ArrowLeft, ExternalLink, ImagePlus, Trash2 } from "lucide-react";
import { articleHtmlToText, readingMinutes, summaryToText, type AdminArticle } from "@/lib/content/articles";
import { deleteArticle, saveArticle } from "../actions";
import { DeleteDialog } from "./DeleteDialog";
import { useImageUpload } from "./fields";

const BROWN = "#6B4E37";
const DARK = "#241A13";
const numericId = (gid: string) => gid.split("/").pop() ?? "";
const TOPICS = ["Guides", "Destinations", "Perspectives", "Slow Travel", "India", "Adventure"];
const lastUpdate = (iso?: string) =>
  !iso || Number.isNaN(Date.parse(iso))
    ? "Saved in Shopify"
    : "Last update " + new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).replace(",", " at");

function SideCard({ title, help, children }: { title: string; help: string; children: React.ReactNode }) {
  return (
    <Paper sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 1.5, height: "100%" }}>
      <Box>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 16 }}>{title}</Typography>
        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{help}</Typography>
      </Box>
      {children}
    </Paper>
  );
}

function Label({ children, required, htmlFor }: { children: React.ReactNode; required?: boolean; htmlFor?: string }) {
  return (
    <Typography component="label" htmlFor={htmlFor} sx={{ display: "block", fontSize: 14, fontWeight: 600, mb: 0.75 }}>
      {children}{required && <Box component="span" sx={{ color: "error.main" }}> *</Box>}
    </Typography>
  );
}

function Cover({ url, alt, onUrl, onAlt, missing }: { url: string; alt: string; onUrl: (v: string) => void; onAlt: (v: string) => void; missing: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const { upload, busy, status, accept } = useImageUpload(onUrl);
  return (
    <Paper sx={{ p: 2.5, borderColor: missing ? "error.main" : undefined, borderWidth: missing ? 2 : undefined, borderStyle: missing ? "solid" : undefined }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "baseline", mb: 1.5 }}>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 16 }}>Cover image <Box component="span" sx={{ color: "error.main" }}>*</Box></Typography>
        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>Wide, at least 1600 × 900 px</Typography>
      </Stack>
      <input ref={input} type="file" accept={accept} hidden aria-label="Upload cover image" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
      {url ? (
        <Box sx={{ position: "relative", borderRadius: 3, overflow: "hidden", aspectRatio: "16 / 9", bgcolor: "#F4ECE2" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          <Stack direction="row" spacing={1} sx={{ position: "absolute", right: 10, bottom: 10 }}>
            <Button size="small" variant="contained" disabled={busy} onClick={() => input.current?.click()} sx={{ bgcolor: "rgba(36,26,19,0.85)", "&:hover": { bgcolor: DARK } }}>
              {busy ? "Uploading…" : "Replace"}
            </Button>
          </Stack>
        </Box>
      ) : (
        <Box
          component="button"
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          sx={{
            width: "100%", aspectRatio: "16 / 9", borderRadius: 3, border: "2px dashed", borderColor: missing ? "error.main" : "#D9CBBB",
            bgcolor: "#FBF7F2", color: BROWN, display: "grid", placeItems: "center", cursor: "pointer", font: "inherit",
            "&:hover": { bgcolor: "#F4ECE2" }, "&:focus-visible": { outline: `2px solid ${BROWN}`, outlineOffset: 2 },
          }}
        >
          <Stack sx={{ alignItems: "center", gap: 1 }}>
            <ImagePlus size={28} aria-hidden="true" />
            <Typography sx={{ fontWeight: 600 }}>{busy ? "Uploading…" : "Upload cover image"}</Typography>
            <Typography sx={{ fontSize: 13, color: "text.secondary" }}>JPG, PNG or WebP, up to 5 MB</Typography>
          </Stack>
        </Box>
      )}
      {missing && <Typography role="alert" sx={{ color: "error.main", fontSize: 14, mt: 1 }}>Add a cover image before saving.</Typography>}
      {status && <Typography role="status" sx={{ fontSize: 14, mt: 1 }} color={busy ? "text.secondary" : "error"}>{status}</Typography>}
      <Box sx={{ mt: 2 }}>
        <Label htmlFor="cover-alt">Image description (alt text)</Label>
        <TextField id="cover-alt" fullWidth size="small" value={alt} onChange={(e) => onAlt(e.target.value)} placeholder="e.g. Bamboo path in Kyoto at sunrise" />
      </Box>
    </Paper>
  );
}

export function ArticleEditor({ article }: { article: AdminArticle | null }) {
  const router = useRouter();
  const isNew = article === null;
  const initialBody = articleHtmlToText(article?.body ?? "");
  const initialSummary = summaryToText(article?.summary ?? "");

  const [title, setTitle] = useState(article?.title ?? "");
  const [author, setAuthor] = useState(article?.author ?? "Nomadica");
  const [tags, setTags] = useState<string[]>(article?.tags ?? []);
  const [summary, setSummary] = useState(initialSummary);
  const [body, setBody] = useState(initialBody);
  const [imageUrl, setImageUrl] = useState(article?.imageUrl ?? "");
  const [imageAlt, setImageAlt] = useState(article?.imageAlt ?? "");
  const [published, setPublished] = useState(article?.published ?? false);
  const [triedSave, setTriedSave] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const live = !isNew && article.published;

  const form = { title, author, tags, summary, body, imageUrl, imageAlt, published };
  const guard = useEditorGuard(form);

  function save(mode: "draft" | "publish" | "keep") {
    setTriedSave(true);
    if (!imageUrl) return setToast({ kind: "error", text: "Add a cover image before saving." });
    if (!title.trim()) return setToast({ kind: "error", text: "Give the article a title." });
    if (!body.trim()) return setToast({ kind: "error", text: "Write the article before saving." });
    const nextPublished = mode === "keep" ? published : mode === "publish";
    startTransition(() => guard.once(async () => {
      const r = await saveArticle(article?.id ?? null, {
        title,
        body,
        bodyChanged: isNew || body !== initialBody,
        summary,
        summaryChanged: isNew || summary !== initialSummary,
        author,
        tags,
        imageUrl,
        imageAlt,
        published: nextPublished,
      });
      if (!r.ok) return setToast({ kind: "error", text: r.error });
      setPublished(nextPublished);
      guard.markSaved({ ...form, published: nextPublished });
      setToast({ kind: "success", text: r.message ?? "Saved." });
      if (isNew && r.id) router.replace(`/admin/articles/${numericId(r.id)}`);
      else router.refresh();
    }));
  }

  return (
    <Box component="form" noValidate onSubmit={(e: React.FormEvent) => { e.preventDefault(); save(live ? "keep" : "publish"); }}>
      <Paper sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Tooltip title="Back to Journal">
          <IconButton component={Link} href="/admin/articles" aria-label="Back to Journal" sx={{ border: "1px solid #EAE2D7", borderRadius: 2.5 }}>
            <ArrowLeft size={18} />
          </IconButton>
        </Tooltip>
        <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
          <Typography component="h1" sx={{ fontWeight: 700, fontSize: 20, lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {isNew ? "Write new article" : article.title}
          </Typography>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            {isNew ? "Not saved yet · saved straight into Shopify" : lastUpdate(article.updatedAt)}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          {!isNew && (
            <Tooltip title="Delete article">
              <IconButton aria-label="Delete article" onClick={() => setDeleting(true)} sx={{ border: "1px solid #F3C9C4", borderRadius: 2.5, color: "error.main", bgcolor: "#FDF3F2" }}>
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

      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "5fr 7fr" }, alignItems: "start" }}>
        <Stack spacing={2.5}>
          <Cover url={imageUrl} alt={imageAlt} onUrl={setImageUrl} onAlt={setImageAlt} missing={triedSave && !imageUrl} />
          <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            <SideCard title="Visibility" help={live ? "Switch off and save to hide it from the Journal." : "Drafts are only seen here. Publish to show it."}>
              <FormControlLabel control={<Switch checked={published} onChange={(e) => setPublished(e.target.checked)} />} label={published ? "On the Journal" : "Hidden (draft)"} />
            </SideCard>
            <SideCard title="Preview" help="See the article the way readers do.">
              {isNew || !article.published ? (
                <Button variant="outlined" disabled fullWidth>{isNew ? "Save first to preview" : "Publish to preview"}</Button>
              ) : (
                <Button variant="outlined" fullWidth href={`/journal/${encodeURIComponent(article.handle)}`} target="_blank" rel="noreferrer" endIcon={<ExternalLink size={16} aria-hidden="true" />}>
                  Preview
                </Button>
              )}
            </SideCard>
          </Box>
        </Stack>

        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 1, mb: 2.5 }}>
            <Box>
              <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18 }}>Article details</Typography>
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>Shown on the website&apos;s Journal page.</Typography>
            </Box>
            <Chip label={published ? "Published" : "Draft"} size="small" sx={{ fontWeight: 600, bgcolor: published ? "#E6F4EC" : "#F4ECE2", color: published ? "#1F7A4D" : BROWN }} />
          </Stack>
          <Stack spacing={2.5}>
            <Box>
              <Label required htmlFor="article-title">Title</Label>
              <TextField id="article-title" fullWidth value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. A Weekend in the Western Ghats" error={triedSave && !title.trim()} />
            </Box>
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
              <Box>
                <Label htmlFor="article-author">Author</Label>
                <TextField id="article-author" fullWidth value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Nomadica" />
              </Box>
              <Box>
                <Label>Topics</Label>
                <Autocomplete
                  multiple
                  freeSolo
                  options={TOPICS}
                  value={tags}
                  onChange={(_, v) => setTags([...new Set(v.map((t) => String(t).trim()).filter(Boolean))].slice(0, 20))}
                  renderInput={(params) => <TextField {...params} placeholder={tags.length ? "" : "Choose or type, then Enter"} slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Topics" } }} />}
                />
              </Box>
            </Box>
            <Box>
              <Label htmlFor="article-summary">Short summary</Label>
              <TextField id="article-summary" fullWidth multiline minRows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="One or two lines shown under the title on the Journal page." helperText={`${summary.length} / 300 recommended`} />
            </Box>
            <Box>
              <Label required htmlFor="article-body">Article</Label>
              <TextField id="article-body" fullWidth multiline minRows={14} value={body} onChange={(e) => setBody(e.target.value)} error={triedSave && !body.trim()} placeholder={"Start writing your story…\n\n## A heading\n\nA paragraph. Leave a blank line between paragraphs."} />
              <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", gap: 1, mt: 1 }}>
                <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                  Blank line = new paragraph · <b>##</b> heading · <b>-</b> bullet list · <b>&gt;</b> quote · <b>**bold**</b> · [link text](https://…)
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: "text.secondary", whiteSpace: "nowrap" }}>{readingMinutes(body)} min read</Typography>
              </Stack>
            </Box>
          </Stack>
        </Paper>
      </Box>

      <Snackbar open={!!toast} autoHideDuration={6000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? <Alert severity={toast.kind} onClose={() => setToast(null)} variant="filled" role="status">{toast.text}</Alert> : undefined}
      </Snackbar>

      {article && deleting && (
        <DeleteDialog
          name={article.title}
          what="article"
          detail="This deletes the article from Shopify and the Journal page, and can’t be undone. To take it off the website for now, switch Visibility off instead."
          onClose={() => setDeleting(false)}
          onDelete={(typed) => deleteArticle(article.id, typed)}
          onDeleted={() => { router.replace("/admin/articles"); router.refresh(); }}
        />
      )}
    </Box>
  );
}

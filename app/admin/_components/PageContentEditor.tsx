"use client";
// Edit an information page (About, Sustainability, FAQ) or a store policy (Privacy, Returns,
// Shipping, Terms). Saved in Shopify: pages as Shopify Pages, policies as Shopify's store
// policies. Until something is saved the website shows its built-in text, which is filled in
// here so the owner edits what customers see today.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, Chip, FormControlLabel, IconButton, Paper, Snackbar, Stack, Switch, TextField, Tooltip, Typography } from "@mui/material";
import { ArrowLeft, ExternalLink, RotateCcw } from "lucide-react";
import type { SitePageDef } from "@/lib/content/default-pages";
import { restoreBuiltInText, saveSitePageContent } from "../page-actions";
import { useEditorGuard } from "./useEditorGuard";

const BROWN = "#6B4E37";
const DARK = "#241A13";

const lastUpdate = (iso: string | null) =>
  !iso || Number.isNaN(Date.parse(iso))
    ? "Saved in Shopify"
    : "Saved in Shopify · last update " + new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).replace(",", " at");

function SideCard({ title, help, children }: { title: string; help?: string; children?: React.ReactNode }) {
  return (
    <Paper sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 16 }}>{title}</Typography>
        {help && <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{help}</Typography>}
      </Box>
      {children}
    </Paper>
  );
}

export interface PageEditorInitial {
  title: string;
  /** In the simple text format (see lib/content/articles.ts). */
  body: string;
  published: boolean;
  /** False while the website shows its built-in text (nothing in Shopify yet). */
  saved: boolean;
  updatedAt: string | null;
}

export function PageContentEditor({ def, initial, builtIn, canEdit }: {
  def: SitePageDef;
  initial: PageEditorInitial;
  /** The website's built-in title and text, put back by "Use built-in text". */
  builtIn: { title: string; body: string };
  canEdit: boolean;
  demo: boolean;
}) {
  const router = useRouter();
  const isPolicy = def.kind === "policy";
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [published, setPublished] = useState(initial.published);
  const [triedSave, setTriedSave] = useState(false);
  const [toast, setToast] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const form = { title, body, published };
  const guard = useEditorGuard(form);
  const shownOnSite = initial.saved && (isPolicy || initial.published);

  function save() {
    setTriedSave(true);
    if (!canEdit) return;
    if (!isPolicy && !title.trim()) return setToast({ kind: "error", text: "Give the page a title." });
    if (!body.trim()) return setToast({ kind: "error", text: isPolicy ? "Write the policy before saving." : "Write the page text before saving." });
    startTransition(() => guard.once(async () => {
      const r = await saveSitePageContent(def.key, {
        title,
        body,
        bodyChanged: !initial.saved || body !== initial.body,
        published,
      });
      if (!r.ok) return setToast({ kind: "error", text: r.error });
      guard.markSaved();
      setToast({ kind: "success", text: r.message });
      router.refresh();
    }));
  }

  function restore() {
    const what = isPolicy
      ? "This removes the policy from Shopify. The website goes back to its built-in text, which uses the shop rules from Website details."
      : "This hides the page in Shopify (your text is kept there). The website goes back to its built-in text.";
    if (!window.confirm(`${what}${guard.dirty ? "\n\nYour unsaved changes here will be lost." : ""}\n\nContinue?`)) return;
    startTransition(() => guard.once(async () => {
      const r = await restoreBuiltInText(def.key);
      if (!r.ok) return setToast({ kind: "error", text: r.error });
      const next = { title: builtIn.title, body: builtIn.body, published: true };
      setTitle(next.title);
      setBody(next.body);
      setPublished(next.published);
      guard.markSaved(next);
      setToast({ kind: "success", text: r.message });
      router.refresh();
    }));
  }

  return (
    <Box component="form" noValidate onSubmit={(e: React.FormEvent) => { e.preventDefault(); save(); }}>
      <Paper sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        {/* About is in the side menu, not in the help & policy list. */}
        {def.key !== "about" && (
          <Tooltip title="Back to help & policy pages">
            <IconButton component={Link} href="/admin/pages" aria-label="Back to help and policy pages" sx={{ border: "1px solid #EAE2D7", borderRadius: 2.5 }}>
              <ArrowLeft size={18} />
            </IconButton>
          </Tooltip>
        )}
        <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
          <Typography component="h1" sx={{ fontWeight: 700, fontSize: 20, lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {def.label}
          </Typography>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            {initial.saved ? lastUpdate(initial.updatedAt) : "Not saved in Shopify yet · the website shows the built-in text"}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          {shownOnSite && canEdit && (
            <Button variant="outlined" disabled={pending} onClick={restore} startIcon={<RotateCcw size={16} aria-hidden="true" />} sx={{ borderColor: "#D9CBBB", color: "text.primary" }}>
              Use built-in text
            </Button>
          )}
          <Button type="submit" variant="contained" disabled={pending || !canEdit} sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" }, px: 3 }}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </Stack>
      </Paper>

      {!canEdit && (
        <Alert severity="info" sx={{ mb: 2.5 }}>
          Only an owner can change policies, because they are legal text. You can read the text here.
        </Alert>
      )}
      {!initial.saved && (
        <Alert severity="info" sx={{ mb: 2.5 }}>
          Below is the text the website shows today. Change what you need and press Save: it is stored in Shopify, and from then on the
          website shows your saved text.
        </Alert>
      )}
      {/* The demo banner at the top of every admin page already explains demo mode. */}
      {initial.saved && !isPolicy && !initial.published && (
        <Alert severity="warning" sx={{ mb: 2.5 }}>
          Your saved text is hidden, so the website shows the built-in text. To show your text, turn on
          {" "}<strong>Show this text</strong> under “Show on website” and press Save.
        </Alert>
      )}

      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "8fr 4fr" }, alignItems: "start" }}>
        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 1, mb: 2.5 }}>
            <Box>
              <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18 }}>{isPolicy ? "Policy text" : "Page text"}</Typography>
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{def.description}</Typography>
            </Box>
            <Chip
              label={shownOnSite ? "Saved in Shopify" : initial.saved ? "Hidden in Shopify" : "Built-in text"}
              size="small"
              sx={{ fontWeight: 600, bgcolor: shownOnSite ? "#E6F4EC" : "#F4ECE2", color: shownOnSite ? "#1F7A4D" : BROWN }}
            />
          </Stack>
          <Stack spacing={2.5}>
            {!isPolicy && (
              <Box>
                <Typography component="label" htmlFor="page-title" sx={{ display: "block", fontSize: 14, fontWeight: 600, mb: 0.75 }}>
                  Title <Box component="span" sx={{ color: "error.main" }}>*</Box>
                </Typography>
                <TextField
                  id="page-title"
                  fullWidth
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  error={triedSave && !title.trim()}
                  helperText="The big heading at the top of the page."
                  slotProps={{ htmlInput: { maxLength: 255, readOnly: !canEdit } }}
                />
              </Box>
            )}
            <Box>
              <Typography component="label" htmlFor="page-body" sx={{ display: "block", fontSize: 14, fontWeight: 600, mb: 0.75 }}>
                Text <Box component="span" sx={{ color: "error.main" }}>*</Box>
              </Typography>
              <TextField
                id="page-body"
                fullWidth
                multiline
                minRows={18}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                error={triedSave && !body.trim()}
                slotProps={{ htmlInput: { readOnly: !canEdit } }}
              />
              <Typography sx={{ fontSize: 12.5, color: "text.secondary", mt: 1 }}>
                Blank line = new paragraph · <b>##</b> section heading · <b>###</b> smaller heading · <b>-</b> bullet list · <b>**bold**</b> · [link text](https://… or /page)
              </Typography>
              {def.key === "faq" && (
                <Typography sx={{ fontSize: 12.5, color: "text.secondary", mt: 0.5 }}>
                  FAQ: <b>##</b> starts a topic, <b>###</b> is a question, and the lines under it are the answer.
                </Typography>
              )}
              {isPolicy && (
                <Typography sx={{ fontSize: 12.5, color: "text.secondary", mt: 0.5 }}>
                  Each <b>##</b> heading becomes a numbered section in the contents list. A first section called &quot;At a glance&quot; is shown as a summary box.
                </Typography>
              )}
            </Box>
          </Stack>
        </Paper>

        <Stack spacing={2.5}>
          {!isPolicy && (
            <SideCard title="Show on website" help="Off: the text stays in Shopify, and the website shows its built-in text.">
              <FormControlLabel
                control={<Switch checked={published} disabled={!canEdit} onChange={(e) => setPublished(e.target.checked)} />}
                label={published ? "Show this text" : "Use built-in text"}
              />
            </SideCard>
          )}
          <SideCard title="On the website" help={def.path}>
            <Button variant="outlined" fullWidth href={def.path} target="_blank" rel="noreferrer" endIcon={<ExternalLink size={16} aria-hidden="true" />}>
              View on website
            </Button>
          </SideCard>
          {isPolicy && (
            <SideCard title="Shop rules">
              <Typography sx={{ fontSize: 14 }}>
                Numbers like the shipping fee, free-shipping amount, return window and delivery days come from{" "}
                <Link href="/admin/website-details" style={{ color: BROWN, fontWeight: 600 }}>Website details</Link>. The built-in text
                updates by itself when you change them there. Once you save your own text here, update those numbers in it yourself.
              </Typography>
            </SideCard>
          )}
          {!isPolicy && (
            <SideCard title="Contact details">
              <Typography sx={{ fontSize: 14 }}>
                The built-in text uses the support email and shop rules from{" "}
                <Link href="/admin/website-details" style={{ color: BROWN, fontWeight: 600 }}>Website details</Link>. Once you save your
                own text, it stays exactly as you wrote it.
              </Typography>
            </SideCard>
          )}
        </Stack>
      </Box>

      <Snackbar open={!!toast} autoHideDuration={6000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? <Alert severity={toast.kind} onClose={() => setToast(null)} variant="filled" role="status">{toast.text}</Alert> : undefined}
      </Snackbar>
    </Box>
  );
}

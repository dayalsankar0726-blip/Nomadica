"use client";
// Logo & banners: the logos, the announcement bar and the top of each page. One form.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, FormControlLabel, Paper, Stack, Switch, Typography } from "@mui/material";
import { ChevronDown, ExternalLink } from "lucide-react";
import { PAGE_BANNERS, type PageBanner, type PageBannerKey } from "@/lib/settings/page-banners";
import type { SiteSettings } from "@/lib/settings/site-settings";
import { saveAppearance } from "../settings-actions";
import { ImageField, LinkField, TextField } from "./fields";
import { useEditorGuard } from "./useEditorGuard";

type Form = Pick<SiteSettings, "brand" | "announcement" | "texts" | "banners">;

function Card({ title, help, children }: { title: string; help: string; children: React.ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17 }}>{title}</Typography>
      <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>{help}</Typography>
      {children}
    </Paper>
  );
}

export function AppearanceEditor({ initial }: { initial: Form }) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(initial);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string; problems?: string[] } | null>(null);
  const [pending, startTransition] = useTransition();
  const guard = useEditorGuard(form);

  const brand = (patch: Partial<Form["brand"]>) => setForm((f) => ({ ...f, brand: { ...f.brand, ...patch } }));
  const announce = (patch: Partial<Form["announcement"]>) => setForm((f) => ({ ...f, announcement: { ...f.announcement, ...patch } }));
  const texts = (patch: Partial<Form["texts"]>) => setForm((f) => ({ ...f, texts: { ...f.texts, ...patch } }));
  const banner = (key: PageBannerKey, patch: Partial<PageBanner>) =>
    setForm((f) => ({ ...f, banners: { ...f.banners, [key]: { ...f.banners[key], ...patch } } }));

  function save(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    startTransition(() => guard.once(async () => {
      try {
        const r = await saveAppearance(form);
        if (!r.ok) return setNotice({ kind: "error", text: r.error, problems: r.problems });
        guard.markSaved(form);
        setNotice({ kind: "success", text: "Saved. The website now shows your changes." });
        router.refresh();
      } catch {
        setNotice({ kind: "error", text: "Couldn’t reach the server. Check your connection and try again." });
      }
    }));
  }

  return (
    <Box component="form" onSubmit={save} noValidate sx={{ display: "grid", gap: 2.5 }}>
      <Card title="Logos" help="Use a wide PNG or JPG, about 1000 px across, with little empty space around it.">
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          <ImageField label="Header logo" optional fit="contain" builtIn="/Nomadica-main-logo.jpg" value={form.brand.headerLogo} onChange={(headerLogo) => brand({ headerLogo })} help="Sits on a light background." />
          <ImageField label="Footer logo" optional fit="contain" builtIn="/Dark-Nomadica-Log.jpg" value={form.brand.footerLogo} onChange={(footerLogo) => brand({ footerLogo })} help="Sits on the dark footer, so use a light version." />
        </Box>
      </Card>

      <Card title="Announcement bar" help="A thin strip above the header on every page except checkout, for offers and notices.">
        <Stack spacing={2}>
          <FormControlLabel control={<Switch checked={form.announcement.on} onChange={(e) => announce({ on: e.target.checked })} />} label="Show the announcement bar" />
          <TextField label="Message" value={form.announcement.text} onChange={(text) => announce({ text })} placeholder="Free shipping this weekend" help={`${form.announcement.text.length} of 140 characters. Short messages fit on one line on phones.`} />
          <LinkField label="Link (optional)" value={form.announcement.link} onChange={(link) => announce({ link })} />
        </Stack>
      </Card>

      <Card title="Footer & product page texts" help="Short texts that repeat across the website. Leave a box empty to hide that text.">
        <Stack spacing={2}>
          <TextField label="Text under the footer logo" value={form.texts.footer} onChange={(footer) => texts({ footer })} />
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            {form.texts.badges.map((b, i) => (
              <TextField key={i} label={`Product page badge ${i + 1}`} value={b} onChange={(v) => texts({ badges: form.texts.badges.map((x, j) => (j === i ? v : x)) })} />
            ))}
          </Box>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>A fifth badge shows your free shipping amount from Website details.</Typography>
        </Stack>
      </Card>

      <Card title="Page banners" help="The picture, heading and short text at the top of each page. Wide pictures without text on them work best, about 2000 × 700 px. Pictures behind a heading are lightened so it stays readable.">
        {PAGE_BANNERS.map((p) => {
          const b = form.banners[p.key];
          return (
            <Accordion key={p.key} disableGutters elevation={0} sx={{ "&:before": { bgcolor: "#EFE7DD" } }}>
              <AccordionSummary expandIcon={<ChevronDown size={18} />} sx={{ px: 1 }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={b.image || p.image} alt="" style={{ width: 64, height: 40, objectFit: "cover", borderRadius: 6, flexShrink: 0 }} />
                  <Typography sx={{ fontWeight: 600 }}>{p.label}</Typography>
                </Stack>
              </AccordionSummary>
              <AccordionDetails sx={{ px: 1 }}>
                <Stack spacing={2}>
                  <ImageField label={`${p.label} picture`} optional builtIn={p.image} value={b.image} onChange={(image) => banner(p.key, { image })} help={p.help} />
                  {p.editTitle && <TextField label="Heading" value={b.title} onChange={(title) => banner(p.key, { title })} placeholder={p.title} help={b.title ? undefined : `Empty shows “${p.title}”.`} />}
                  {p.editText && <TextField label="Short text" value={b.text} onChange={(text) => banner(p.key, { text })} help="Leave empty to hide it." />}
                  {p.path && <Box><Button size="small" href={p.path} target="_blank" rel="noopener" endIcon={<ExternalLink size={14} />}>View page</Button></Box>}
                </Stack>
              </AccordionDetails>
            </Accordion>
          );
        })}
      </Card>

      {notice && (
        <Alert severity={notice.kind} role={notice.kind === "error" ? "alert" : "status"}>
          {notice.text}
          {notice.problems && <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>{notice.problems.map((x) => <li key={x}>{x}</li>)}</Box>}
        </Alert>
      )}
      <Box sx={{ position: "sticky", bottom: 0, zIndex: 2, py: 1.5, bgcolor: "background.default", display: "flex", justifyContent: "flex-end", gap: 1.5, alignItems: "center" }}>
        {guard.dirty && <Typography sx={{ fontSize: 14, color: "text.secondary" }}>Changes not saved</Typography>}
        <Button type="submit" variant="contained" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
      </Box>
    </Box>
  );
}

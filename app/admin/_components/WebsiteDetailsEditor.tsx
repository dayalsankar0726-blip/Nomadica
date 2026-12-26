"use client";
// Website details: contact, shop rules, payments and collection order. One form, saved to Shopify.
// Every page of the website reads these, so the footer, bag, checkout, product pages and
// policy pages always agree.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, FormControlLabel, IconButton, InputAdornment, Paper, Stack, Switch, TextField, Tooltip, Typography } from "@mui/material";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { SiteSettings } from "@/lib/settings/site-settings";
import { saveSiteSettings } from "../settings-actions";
import { useEditorGuard } from "./useEditorGuard";

type Form = {
  contact: Record<keyof SiteSettings["contact"], string>;
  rules: Record<keyof SiteSettings["rules"], string>;
  payments: SiteSettings["payments"];
  collectionOrder: string[];
};

const toForm = (s: SiteSettings): Form => ({
  contact: Object.fromEntries(Object.entries(s.contact).map(([k, v]) => [k, v ?? ""])) as Form["contact"],
  rules: Object.fromEntries(Object.entries(s.rules).map(([k, v]) => [k, String(v)])) as Form["rules"],
  payments: s.payments,
  collectionOrder: s.collectionOrder,
});

function Section({ title, help, children }: { title: string; help: string; children: React.ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17 }}>{title}</Typography>
      <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>{help}</Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>{children}</Box>
    </Paper>
  );
}

export function WebsiteDetailsEditor({ initial, collections, canEdit }: {
  initial: SiteSettings;
  collections: { handle: string; title: string }[] | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(() => toForm(initial));
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string; problems?: string[] } | null>(null);
  const [pending, startTransition] = useTransition();
  const guard = useEditorGuard(form);

  const contact = (key: keyof Form["contact"]) => ({
    value: form.contact[key],
    disabled: !canEdit,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, contact: { ...f.contact, [key]: e.target.value } })),
  });
  const rule = (key: keyof Form["rules"]) => ({
    value: form.rules[key],
    disabled: !canEdit,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, rules: { ...f.rules, [key]: e.target.value } })),
  });
  const rupees = { input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> } };

  // Every collection in the store, in the saved order first; then any the order doesn't list yet.
  const known = new Map((collections ?? []).map((c) => [c.handle, c.title]));
  const ordered = [
    ...form.collectionOrder.filter((h) => known.has(h)),
    ...[...known.keys()].filter((h) => !form.collectionOrder.includes(h)),
  ];
  const move = (i: number, by: number) => {
    const next = [...ordered];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setForm((f) => ({ ...f, collectionOrder: next }));
  };

  function save(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const payload = {
      contact: form.contact,
      rules: form.rules,
      payments: form.payments,
      // Keep handles for collections this list can't see (e.g. Shopify unreachable), so nothing is lost.
      collectionOrder: collections ? ordered : form.collectionOrder,
    };
    startTransition(() => guard.once(async () => {
      const r = await saveSiteSettings(payload);
      if (r.ok) {
        guard.markSaved(form);
        setNotice({ kind: "success", text: "Saved. Every page of the website now shows these details." });
        router.refresh();
      } else {
        setNotice({ kind: "error", text: r.error, problems: r.problems });
      }
    }));
  }

  return (
    <Box component="form" onSubmit={save} noValidate sx={{ display: "grid", gap: 2.5 }}>
      {!canEdit && <Alert severity="info">Only an owner can change these details.</Alert>}
      {notice && (
        <Alert severity={notice.kind} role={notice.kind === "error" ? "alert" : "status"}>
          {notice.text}
          {notice.problems && <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>{notice.problems.map((p) => <li key={p}>{p}</li>)}</Box>}
        </Alert>
      )}

      <Section title="Shop rules" help="Used by the bag, checkout, product pages, footer and the shipping and return policy pages.">
        <TextField label="Free shipping on orders from" type="number" {...rule("freeShippingThreshold")} slotProps={rupees} helperText="Orders at or above this amount ship free." />
        <TextField label="Shipping fee below that amount" type="number" {...rule("shippingFee")} slotProps={rupees} />
        <TextField label="Return window (days after delivery)" type="number" {...rule("returnDays")} />
        <TextField label="Report damaged items within (hours)" type="number" {...rule("damageReportHours")} />
        <TextField label="Packing time (business days)" {...rule("processingDays")} helperText="A number or range, like 1–3" />
        <TextField label="Delivery time after dispatch (business days)" {...rule("deliveryDays")} helperText="A number or range, like 4–7" />
        <TextField label="Refund time (business days)" {...rule("refundDays")} helperText="A number or range, like 5–7" />
      </Section>

      <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17 }}>Payments</Typography>
        <FormControlLabel
          sx={{ mt: 1 }}
          control={<Switch checked={form.payments.cod} disabled={!canEdit} onChange={(e) => setForm((f) => ({ ...f, payments: { cod: e.target.checked } }))} />}
          label="Offer cash on delivery"
        />
        <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
          When off, customers can only pay online, and the bag, product pages, footer and built-in FAQ stop mentioning cash on delivery. Orders already placed don&apos;t change.
        </Typography>
        {!form.payments.cod && <Alert severity="warning" sx={{ mt: 1.5 }}>Online payment (Razorpay) becomes the only way to order, so check it works first. If you saved your own FAQ or Terms text, update it too.</Alert>}
      </Paper>

      <Section title="Contact details" help="Shown in the footer, the Contact page, order emails and policy pages. Leave a box empty to hide it.">
        <TextField label="Support email" type="email" required {...contact("supportEmail")} />
        <TextField label="Support reply time" {...contact("supportResponse")} helperText="Like 24–48 business hours" />
        <TextField label="Phone" {...contact("supportPhone")} placeholder="+91 98765 43210" />
        <TextField label="WhatsApp number" {...contact("whatsappNumber")} placeholder="919876543210" helperText="With the country code, digits only" />
        <TextField label="Instagram link" {...contact("instagram")} placeholder="https://instagram.com/nomadica" />
        <TextField label="Facebook link" {...contact("facebook")} placeholder="https://facebook.com/nomadica" />
        <TextField label="Registered business name" {...contact("legalName")} />
        <TextField label="GSTIN" {...contact("gstin")} placeholder="15 letters and numbers" />
        <TextField label="Registered address" multiline minRows={2} {...contact("registeredAddress")} sx={{ gridColumn: { md: "1 / -1" } }} />
      </Section>

      <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17 }}>Collection order</Typography>
        <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>
          The order collections appear in on the home page, the Collections page and the home page collection rows.
        </Typography>
        {collections === null ? (
          <Alert severity="warning">Couldn&apos;t load the collections from Shopify, so the order can&apos;t be changed right now.</Alert>
        ) : ordered.length === 0 ? (
          <Typography sx={{ color: "text.secondary" }}>No collections yet. Add one on the Collections page.</Typography>
        ) : (
          <Stack component="ol" spacing={1} sx={{ listStyle: "none", p: 0, m: 0 }}>
            {ordered.map((h, i) => (
              <Stack component="li" key={h} direction="row" spacing={1} sx={{ alignItems: "center", p: 1, pl: 1.5, border: "1px solid #EFE7DD", borderRadius: 2.5 }}>
                <Typography sx={{ width: 24, color: "text.secondary", fontWeight: 600 }}>{i + 1}</Typography>
                <Typography sx={{ flex: 1, fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>{known.get(h)}</Typography>
                <Tooltip title="Move up"><span><IconButton aria-label={`Move ${known.get(h)} up`} disabled={!canEdit || i === 0} onClick={() => move(i, -1)}><ArrowUp size={18} /></IconButton></span></Tooltip>
                <Tooltip title="Move down"><span><IconButton aria-label={`Move ${known.get(h)} down`} disabled={!canEdit || i === ordered.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></IconButton></span></Tooltip>
              </Stack>
            ))}
          </Stack>
        )}
      </Paper>

      {canEdit && (
        <Box sx={{ position: "sticky", bottom: 0, py: 1.5, bgcolor: "background.default", display: "flex", justifyContent: "flex-end", gap: 1.5, alignItems: "center" }}>
          {guard.dirty && <Typography sx={{ fontSize: 14, color: "text.secondary" }}>Changes not saved</Typography>}
          <Button type="submit" variant="contained" disabled={pending}>{pending ? "Saving…" : "Save details"}</Button>
        </Box>
      )}
    </Box>
  );
}

"use client";
// Settings: the signed-in account, the Shopify connection and the access the Shopify app needs.
import Link from "next/link";
import { Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import { CheckCircle2, CircleAlert, FileText, KeyRound, Link2, Store, Users } from "lucide-react";

export const SHOPIFY_SCOPES: { scope: string; why: string }[] = [
  { scope: "read_products, write_products", why: "Products and collections pages" },
  { scope: "read_inventory, write_inventory", why: "Inventory page: stock for each size" },
  { scope: "read_locations", why: "Which warehouse the stock is in" },
  { scope: "read_publications, write_publications", why: "Show or hide products on the website" },
  { scope: "read_content, write_content", why: "Articles for the Journal page (Shopify blog), Website details, and Logo & banners" },
  { scope: "read_online_store_pages, write_online_store_pages", why: "About, Sustainability and FAQ pages" },
  { scope: "read_legal_policies, write_legal_policies", why: "Privacy, return, shipping and terms policies" },
  { scope: "read_online_store_navigation, write_online_store_navigation", why: "Footer links" },
  { scope: "read_orders", why: "Dashboard and Orders (last 60 days)" },
  { scope: "read_all_orders", why: "Orders older than 60 days (Shopify asks for a reason)" },
  { scope: "read_customers", why: "Customers page" },
  { scope: "write_orders, read_draft_orders, write_draft_orders", why: "Website checkout and customers cancelling an order" },
  { scope: "Protected customer data: name, email, phone, address", why: "Names and contact details on Orders and Customers" },
];

function Card({ icon: Icon, title, children }: { icon: React.ComponentType<{ size?: number }>; title: string; children: React.ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mb: 1.5 }}>
        <Box sx={{ width: 34, height: 34, borderRadius: 2, bgcolor: "#F4ECE2", color: "#6B4E37", display: "grid", placeItems: "center" }}><Icon size={17} /></Box>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17 }}>{title}</Typography>
      </Stack>
      {children}
    </Paper>
  );
}

export function SettingsView({ email, role, demo, shopify }: { email: string; role: "owner" | "editor"; demo: boolean; shopify: "connected" | "demo" | "missing" }) {
  return (
    <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, alignItems: "start" }}>
      <Stack spacing={2.5}>
        <Card icon={KeyRound} title="Your account">
          <Typography sx={{ fontWeight: 600 }}>{email}</Typography>
          <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>{role === "owner" ? "Owner: can change everything, including website details, policies and people" : "Editor: can change products, pages, logos and banners"}</Typography>
          {demo
            ? <Typography sx={{ fontSize: 14, color: "text.secondary" }}>The demo login has no password to change.</Typography>
            : <Button component={Link} href="/admin/reset" variant="outlined">Change password</Button>}
        </Card>
        <Card icon={Link2} title="Footer links">
          <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>The link columns at the bottom of every page, for example to add a new collection. The header menu is fixed.</Typography>
          <Button component={Link} href="/admin/settings/footer-links" variant="outlined">Edit footer links</Button>
        </Card>
        <Card icon={FileText} title="Help & policy pages">
          <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>The FAQ, shipping, return, privacy and terms pages on the website.</Typography>
          <Button component={Link} href="/admin/pages" variant="outlined">Edit help &amp; policy pages</Button>
        </Card>
        {role === "owner" && (
          <Card icon={Users} title="People">
            <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 2 }}>Give team members their own login, or remove access.</Typography>
            <Button component={Link} href="/admin/users" variant="outlined">Manage people</Button>
          </Card>
        )}
      </Stack>
      <Card icon={Store} title="Shopify connection">
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2 }}>
          {shopify === "connected" ? <CheckCircle2 size={18} color="#1F7A4D" aria-hidden="true" /> : <CircleAlert size={18} color="#8A5A00" aria-hidden="true" />}
          <Typography sx={{ fontWeight: 600 }}>
            {shopify === "connected" ? "Connected to the Shopify store" : shopify === "demo" ? "Demo mode: showing made-up store data" : "Not connected yet"}
          </Typography>
        </Stack>
        <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 1.5 }}>
          {shopify === "missing" && (
            <Box component="ol" sx={{ pl: 2.5, mt: 0, mb: 1.5, "& li": { mb: 0.5 } }}>
              <li>The store owner creates an app in Shopify&apos;s Dev Dashboard (dev.shopify.com) and installs it on the store.</li>
              <li>In the app&apos;s settings, they turn on the access listed below.</li>
              <li>They copy the app&apos;s Client ID and Client secret into the website settings on Vercel as SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET, with the store address (your-store.myshopify.com) as SHOPIFY_APP_URL, then redeploy.</li>
            </Box>
          )}
          The store owner gives the dashboard&apos;s Shopify app this access. If a page says it has no permission, the matching item is missing.
        </Typography>
        <Stack component="ul" spacing={1} sx={{ listStyle: "none", p: 0, m: 0 }}>
          {SHOPIFY_SCOPES.map((s) => (
            <Box component="li" key={s.scope} sx={{ p: 1.25, borderRadius: 2.5, border: "1px solid #EFE7DD" }}>
              <Chip label={s.scope} size="small" sx={{ fontFamily: "monospace", fontSize: 12, bgcolor: "#F4ECE2", mb: 0.5, height: "auto", "& .MuiChip-label": { whiteSpace: "normal", py: 0.25 } }} />
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{s.why}</Typography>
            </Box>
          ))}
        </Stack>
      </Card>
    </Box>
  );
}

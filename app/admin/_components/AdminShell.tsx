"use client";
// The admin frame: a dark brown sidebar with the menu, a top bar (search, date range,
// account) and a light rounded panel for the page. On phones the sidebar slides in.
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Alert, Avatar, Box, Button, Chip, Divider, Drawer, IconButton, InputBase, ListItemIcon, Menu, MenuItem, Stack, Typography,
} from "@mui/material";
import {
  Boxes, Building2, CalendarDays, CircleHelp, Clapperboard, ExternalLink, FileText, Image as ImageIcon, KeyRound, ListTree, LayoutDashboard, LayoutGrid, LogOut, Menu as MenuIcon, Newspaper, Package,
  PanelsTopLeft, ReceiptText, Ruler, Search, Settings, ShoppingBag, Sparkles, Star, TrendingUp, UserRound, Users,
} from "lucide-react";
import { signOut } from "../actions";
import { DemoContext } from "./DemoContext";

export const SIDEBAR = { bg: "#241A13", text: "#E9DFD3", muted: "#A8988A", accent: "#D9B48C", active: "rgba(217,180,140,0.16)" };
const WIDTH = 248;

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  match: (p: string) => boolean;
  /** Sub-pages, shown indented under this item (like the website's Shop menu). */
  children?: NavItem[];
};
type NavGroup = { title: string; items: NavItem[] };

const under = (...prefixes: string[]) => (p: string) => prefixes.some((x) => p === x || p.startsWith(`${x}/`));

// The "Website" group follows the website's header menu: Home, Shop (with its 4 pages),
// Journal, Inspiration and About. Keep the names the same as on the website. Products are added
// under "Store"; the website pages only choose which of them to show.
function navGroups(isOwner: boolean): NavGroup[] {
  return [
    {
      title: "Store",
      items: [
        { href: "/admin", label: "Dashboard", icon: LayoutDashboard, match: (p) => p === "/admin" },
        { href: "/admin/orders", label: "Orders", icon: ReceiptText, match: under("/admin/orders") },
        { href: "/admin/products", label: "Products", icon: Package, match: under("/admin/products") },
        { href: "/admin/inventory", label: "Inventory", icon: Boxes, match: under("/admin/inventory") },
        { href: "/admin/size-charts", label: "Size charts", icon: Ruler, match: under("/admin/size-charts") },
        { href: "/admin/customers", label: "Customers", icon: UserRound, match: under("/admin/customers") },
      ],
    },
    {
      title: "Website pages",
      items: [
        { href: "/admin/home-page", label: "Home", icon: PanelsTopLeft, match: under("/admin/home-page", "/admin/sections") },
        {
          href: "/admin/shop/shop-all",
          label: "Shop",
          icon: ShoppingBag,
          match: () => false,
          children: [
            { href: "/admin/shop/shop-all", label: "Shop All", icon: ShoppingBag, match: under("/admin/shop/shop-all") },
            { href: "/admin/shop/new-arrivals", label: "New Arrivals", icon: Star, match: under("/admin/shop/new-arrivals") },
            { href: "/admin/shop/best-sellers", label: "Best Sellers", icon: TrendingUp, match: under("/admin/shop/best-sellers") },
            { href: "/admin/collections", label: "Collections", icon: LayoutGrid, match: under("/admin/collections") },
          ],
        },
        { href: "/admin/articles", label: "Journal", icon: Newspaper, match: under("/admin/articles") },
        { href: "/admin/videos", label: "Inspiration", icon: Clapperboard, match: under("/admin/videos") },
        { href: "/admin/pages/about", label: "About", icon: Sparkles, match: under("/admin/pages/about") },
      ],
    },
    {
      title: "Website settings",
      items: [
        { href: "/admin/pages", label: "Help & policy pages", icon: FileText, match: (p) => under("/admin/pages", "/admin/policies")(p) && !under("/admin/pages/about")(p) },
        { href: "/admin/menus", label: "Menus", icon: ListTree, match: under("/admin/menus") },
        { href: "/admin/appearance", label: "Logo & banners", icon: ImageIcon, match: under("/admin/appearance") },
        { href: "/admin/website-details", label: "Website details", icon: Building2, match: under("/admin/website-details") },
      ],
    },
    {
      title: "General",
      items: [
        ...(isOwner ? [{ href: "/admin/users", label: "People", icon: Users, match: under("/admin/users") }] : []),
        { href: "/admin/settings", label: "Settings", icon: Settings, match: under("/admin/settings", "/admin/reset") },
        { href: "/admin/help", label: "Help Center", icon: CircleHelp, match: under("/admin/help") },
      ],
    },
  ];
}

function Brand() {
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", px: 1 }}>
      <Box sx={{ width: 34, height: 34, borderRadius: 2, bgcolor: SIDEBAR.accent, color: SIDEBAR.bg, display: "grid", placeItems: "center", fontWeight: 800, fontSize: 18, fontFamily: "'Playfair Display', serif" }}>
        N
      </Box>
      <Typography sx={{ color: "#fff", fontWeight: 700, fontSize: 20, fontFamily: "'Playfair Display', serif", letterSpacing: "-0.01em" }}>Nomadica</Typography>
    </Stack>
  );
}

function NavLink({ item, pathname, onNavigate, small }: { item: NavItem; pathname: string; onNavigate?: () => void; small?: boolean }) {
  const current = item.match(pathname);
  const Icon = item.icon;
  return (
    <Box
      component={Link}
      href={item.href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      sx={{
        display: "flex", alignItems: "center", gap: 1.5, px: 1.5, minHeight: small ? 38 : 42, borderRadius: 2.5,
        color: current ? "#fff" : SIDEBAR.text, textDecoration: "none", fontWeight: current ? 700 : 500, fontSize: small ? 14 : 15,
        bgcolor: current ? SIDEBAR.active : "transparent",
        border: "1px solid", borderColor: current ? "rgba(217,180,140,0.35)" : "transparent",
        "& svg": { color: current ? SIDEBAR.accent : SIDEBAR.muted },
        "&:hover": { bgcolor: current ? SIDEBAR.active : "rgba(255,255,255,0.06)" },
        "&:focus-visible": { outline: `2px solid ${SIDEBAR.accent}`, outlineOffset: 2 },
      }}
    >
      <Icon size={small ? 17 : 19} />
      {item.label}
    </Box>
  );
}

function SidebarContent({ groups, pathname, onNavigate }: { groups: NavGroup[]; pathname: string; onNavigate?: () => void }) {
  return (
    <Stack sx={{ height: "100%", p: 2, gap: 2.5 }}>
      <Box sx={{ pt: 1 }}><Brand /></Box>
      <Box component="nav" aria-label="Admin" sx={{ overflowY: "auto", mx: -1, px: 1 }}>
        {groups.map((group) => (
          <Box key={group.title} sx={{ mb: 2.5 }}>
            <Typography component="h2" sx={{ color: SIDEBAR.muted, fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", px: 1.5, mb: 1 }}>
              {group.title}
            </Typography>
            <Stack component="ul" sx={{ listStyle: "none", p: 0, m: 0, gap: 0.5 }}>
              {group.items.map((item) => (
                <li key={item.label}>
                  {item.children ? (
                    <>
                      {/* A heading for the sub-pages, like the website's Shop menu. */}
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 1.5, minHeight: 38, color: SIDEBAR.text, fontWeight: 600, fontSize: 15, "& svg": { color: SIDEBAR.muted } }}>
                        <item.icon size={19} />
                        {item.label}
                      </Box>
                      <Stack component="ul" aria-label={`${item.label} pages`} sx={{ listStyle: "none", p: 0, m: 0, gap: 0.25, ml: 2.25, pl: 1, borderLeft: "1px solid rgba(255,255,255,0.1)" }}>
                        {item.children.map((child) => (
                          <li key={child.href}><NavLink item={child} pathname={pathname} onNavigate={onNavigate} small /></li>
                        ))}
                      </Stack>
                    </>
                  ) : (
                    <NavLink item={item} pathname={pathname} onNavigate={onNavigate} />
                  )}
                </li>
              ))}
            </Stack>
          </Box>
        ))}
      </Box>
      <Box sx={{ mt: "auto", p: 2, borderRadius: 3, bgcolor: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <Typography sx={{ color: "#fff", fontWeight: 700, mb: 0.5 }}>Your website</Typography>
        <Typography sx={{ color: SIDEBAR.muted, fontSize: 13, mb: 1.5 }}>See your changes the way customers do.</Typography>
        <Button
          fullWidth
          href="/"
          target="_blank"
          rel="noreferrer"
          endIcon={<ExternalLink size={16} aria-hidden="true" />}
          sx={{ bgcolor: SIDEBAR.accent, color: SIDEBAR.bg, "&:hover": { bgcolor: "#E6C6A2" } }}
        >
          View website
        </Button>
      </Box>
    </Stack>
  );
}

function TopBar({ email, isOwner, demo, dateLabel, onMenu }: { email: string; isOwner: boolean; demo: boolean; dateLabel: string; onMenu: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const initials = email.slice(0, 2).toUpperCase();
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", px: { xs: 1.5, md: 3 }, py: 1.5, minHeight: 72 }}>
      <IconButton aria-label="Open menu" onClick={onMenu} sx={{ display: { md: "none" }, color: "#fff" }}><MenuIcon size={22} /></IconButton>
      <Box sx={{ display: { xs: "block", md: "none" }, flex: 1 }}><Brand /></Box>
      <Box
        component="form"
        role="search"
        onSubmit={(e: React.FormEvent) => {
          e.preventDefault();
          router.push(q.trim() ? `/admin/products?q=${encodeURIComponent(q.trim())}` : "/admin/products");
        }}
        sx={{
          display: { xs: "none", md: "flex" }, alignItems: "center", gap: 1, flex: "0 1 440px", px: 2, height: 44, borderRadius: 3,
          bgcolor: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.08)", color: SIDEBAR.muted,
        }}
      >
        <Search size={18} aria-hidden="true" />
        <InputBase
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search products…"
          inputProps={{ "aria-label": "Search products" }}
          sx={{ flex: 1, color: "#fff", "& input::placeholder": { color: SIDEBAR.muted, opacity: 1 } }}
        />
      </Box>
      <Box sx={{ flex: 1, display: { xs: "none", md: "block" } }} />
      {demo && <Chip label="Demo" size="small" sx={{ bgcolor: SIDEBAR.accent, color: SIDEBAR.bg, fontWeight: 700 }} />}
      <Stack direction="row" spacing={1} sx={{ display: { xs: "none", lg: "flex" }, alignItems: "center", px: 2, height: 44, borderRadius: 3, border: "1px solid rgba(255,255,255,0.12)", color: SIDEBAR.text, fontSize: 14 }}>
        <CalendarDays size={17} aria-hidden="true" />
        <span>{dateLabel}</span>
      </Stack>
      <Button
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
        aria-label={`Account: ${email}`}
        sx={{ color: "#fff", gap: 1.25, px: 1, borderRadius: 3, textAlign: "left" }}
      >
        <Avatar sx={{ width: 36, height: 36, bgcolor: SIDEBAR.accent, color: SIDEBAR.bg, fontSize: 14, fontWeight: 700 }}>{initials}</Avatar>
        <Box sx={{ display: { xs: "none", sm: "block" }, lineHeight: 1.2 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 700, maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{email}</Typography>
          <Typography sx={{ fontSize: 12, color: SIDEBAR.muted }}>{isOwner ? "Owner" : "Editor"}</Typography>
        </Box>
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
        {!demo && (
          <MenuItem component={Link} href="/admin/reset" onClick={() => setAnchor(null)}>
            <ListItemIcon><KeyRound size={18} /></ListItemIcon>Change password
          </MenuItem>
        )}
        <MenuItem component="a" href="/" target="_blank" rel="noreferrer" onClick={() => setAnchor(null)}>
          <ListItemIcon><ExternalLink size={18} /></ListItemIcon>View website
        </MenuItem>
        <Divider />
        <form action={signOut}>
          <MenuItem component="button" type="submit" sx={{ width: "100%" }}>
            <ListItemIcon><LogOut size={18} /></ListItemIcon>Sign out
          </MenuItem>
        </form>
      </Menu>
    </Stack>
  );
}

export function AdminShell({ isOwner, email, demo = false, dateLabel, children }: {
  isOwner: boolean; email: string; demo?: boolean; dateLabel: string; children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const groups = navGroups(isOwner);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: SIDEBAR.bg, display: "flex" }}>
      <Box component="aside" sx={{ width: WIDTH, flexShrink: 0, display: { xs: "none", md: "block" }, position: "sticky", top: 0, height: "100vh" }}>
        <SidebarContent groups={groups} pathname={pathname} />
      </Box>
      <Drawer open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { width: WIDTH + 32, bgcolor: SIDEBAR.bg, border: 0 } } }}>
        <SidebarContent groups={groups} pathname={pathname} onNavigate={() => setOpen(false)} />
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <TopBar email={email} isOwner={isOwner} demo={demo} dateLabel={dateLabel} onMenu={() => setOpen(true)} />
        <Box
          component="main"
          sx={{
            flex: 1, bgcolor: "background.default", px: { xs: 2, sm: 3, lg: 4 }, py: { xs: 2.5, md: 4 }, pb: 8,
            borderRadius: { xs: "20px 20px 0 0", md: "24px 0 0 0" },
          }}
        >
          <Box sx={{ maxWidth: 1400, mx: "auto" }}>
            {demo && (
              <Alert severity="info" sx={{ mb: 3 }}>
                <strong>Demo mode.</strong> Try anything: changes show on this computer’s preview website (localhost) but never reach the live website or Shopify. Sign out to leave the demo.
              </Alert>
            )}
            <DemoContext.Provider value={demo}>{children}</DemoContext.Provider>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

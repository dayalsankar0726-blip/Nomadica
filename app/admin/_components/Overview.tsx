"use client";
// The Dashboard page's cards and charts. Charts are small hand-made SVGs in the brand colours.
import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { Box, Button, Chip, Paper, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, Clapperboard, ExternalLink, Image as ImageIcon, IndianRupee, Megaphone, Newspaper, Package, PanelsTopLeft, Plus, Receipt, ShoppingBag, Truck, Wallet } from "lucide-react";
import type { Kpi, OrderStatus, SalesOverview } from "@/lib/content/analytics";
import type { StatusKey, WebsiteStatus } from "@/lib/content/website-status";

const BROWN = "#6B4E37";
const CARAMEL = "#C9A27E";
const DARK = "#241A13";
const CATEGORY_COLOURS = [BROWN, CARAMEL, DARK, "#E6D3BC", "#9C7A5B"];

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const num = (n: number) => Math.round(n).toLocaleString("en-IN");
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

function Change({ value, onDark }: { value: number | null; onDark?: boolean }) {
  if (value === null) return <Typography component="span" sx={{ fontSize: 13, color: onDark ? "#BFAF9F" : "text.secondary" }}>No earlier data</Typography>;
  const up = value >= 0;
  const colour = up ? (onDark ? "#7FD4A4" : "#1F7A4D") : onDark ? "#F4A3A3" : "#B42318";
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", fontSize: 13 }}>
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", color: colour, fontWeight: 700 }}>
        <Icon size={15} aria-hidden="true" />
        {up ? "+" : ""}{value.toFixed(1)}%
      </Box>
      <Box component="span" sx={{ color: onDark ? "#BFAF9F" : "text.secondary" }}>vs previous 30 days</Box>
    </Stack>
  );
}

function Sparkline({ values, colour }: { values: number[]; colour: string }) {
  const id = useId();
  const max = Math.max(...values, 1);
  const w = 120;
  const h = 44;
  const pts = values.map((v, i) => [(i / Math.max(values.length - 1, 1)) * w, h - (v / max) * (h - 4) - 2]);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colour} stopOpacity={0.35} />
          <stop offset="100%" stopColor={colour} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={colour} strokeWidth={2} strokeLinejoin="round" />
    </svg>
  );
}

function KpiCard({ label, icon: Icon, kpi, format, dark }: {
  label: string; icon: React.ComponentType<{ size?: number }>; kpi: Kpi; format: (n: number) => string; dark?: boolean;
}) {
  return (
    <Paper
      sx={{
        p: 2.5, position: "relative", overflow: "hidden", minHeight: 168, display: "flex", flexDirection: "column", justifyContent: "space-between",
        ...(dark ? { bgcolor: DARK, borderColor: DARK, color: "#fff" } : {}),
      }}
    >
      <Box sx={{ width: 40, height: 40, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: dark ? "rgba(217,180,140,0.18)" : "#F4ECE2", color: dark ? CARAMEL : BROWN }}>
        <Icon size={20} />
      </Box>
      <Box sx={{ position: "absolute", right: 12, top: 52 }}><Sparkline values={kpi.spark} colour={dark ? CARAMEL : CARAMEL} /></Box>
      <Box sx={{ mt: 2 }}>
        <Typography sx={{ fontSize: 14, color: dark ? "#D8CABB" : "text.secondary", fontWeight: 500 }}>{label}</Typography>
        <Typography sx={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.2, my: 0.5 }}>{format(kpi.value)}</Typography>
        <Change value={kpi.change} onDark={dark} />
      </Box>
    </Paper>
  );
}

function CardHeader({ title, subtitle, icon: Icon, action }: { title: string; subtitle?: string; icon: React.ComponentType<{ size?: number }>; action?: React.ReactNode }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start", mb: 2 }}>
      <Box sx={{ width: 34, height: 34, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: "#F4ECE2", color: BROWN, flexShrink: 0 }}>
        <Icon size={18} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17 }}>{title}</Typography>
        {subtitle && <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{subtitle}</Typography>}
      </Box>
      {action}
    </Stack>
  );
}

/** Day-by-day area chart with a hover tooltip; switch between revenue and orders. */
function RevenueChart({ daily }: { daily: SalesOverview["daily"] }) {
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const [hover, setHover] = useState<number | null>(null);
  const gradient = useId();
  const values = daily.map((d) => d[metric]);
  const W = 720;
  const H = 260;
  const pad = { l: 56, r: 12, t: 16, b: 28 };
  const max = useMemo(() => {
    const m = Math.max(...values, 1);
    const step = Math.pow(10, Math.floor(Math.log10(m)));
    return Math.ceil(m / step) * step;
  }, [values]);
  const x = (i: number) => pad.l + (i / Math.max(daily.length - 1, 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  // Smooth line through the points.
  const line = values
    .map((v, i) => {
      if (i === 0) return `M${x(0)},${y(v)}`;
      const cx = (x(i - 1) + x(i)) / 2;
      return `C${cx},${y(values[i - 1])} ${cx},${y(v)} ${x(i)},${y(v)}`;
    })
    .join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => max * f);
  const labelEvery = Math.ceil(daily.length / 6);
  const fmt = metric === "revenue" ? (n: number) => (n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `₹${Math.round(n)}`) : (n: number) => num(n);
  const total = values.reduce((a, b) => a + b, 0);

  return (
    <Paper sx={{ p: 2.5, height: "100%" }}>
      <CardHeader
        icon={IndianRupee}
        title="Sales overview"
        subtitle={`${metric === "revenue" ? inr(total) : `${num(total)} orders`} in the last ${daily.length} days`}
        action={
          <ToggleButtonGroup
            exclusive
            size="small"
            value={metric}
            onChange={(_, v) => v && setMetric(v)}
            aria-label="Chart shows"
            sx={{ "& .MuiToggleButton-root": { px: 2, borderRadius: 999, border: 0, fontWeight: 600, textTransform: "none" }, "& .Mui-selected": { bgcolor: `${DARK} !important`, color: "#fff !important" }, bgcolor: "#F4ECE2", borderRadius: 999, p: 0.5 }}
          >
            <ToggleButton value="revenue">Revenue</ToggleButton>
            <ToggleButton value="orders">Orders</ToggleButton>
          </ToggleButtonGroup>
        }
      />
      <Box sx={{ position: "relative" }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${metric === "revenue" ? "Revenue" : "Orders"} per day for the last ${daily.length} days`} onMouseLeave={() => setHover(null)}>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CARAMEL} stopOpacity={0.45} />
              <stop offset="100%" stopColor={CARAMEL} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#EFE7DD" />
              <text x={pad.l - 10} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#8A7B6E">{fmt(t)}</text>
            </g>
          ))}
          {daily.map((d, i) =>
            i % labelEvery === 0 || i === daily.length - 1 ? (
              <text key={d.date} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#8A7B6E">{shortDate(d.date)}</text>
            ) : null,
          )}
          <path d={`${line} L${x(daily.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#${gradient})`} />
          <path d={line} fill="none" stroke={BROWN} strokeWidth={2.5} />
          {daily.map((d, i) => (
            <rect
              key={d.date}
              x={x(i) - (W - pad.l - pad.r) / daily.length / 2}
              y={pad.t}
              width={(W - pad.l - pad.r) / daily.length}
              height={H - pad.t - pad.b}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          ))}
          {hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} stroke={BROWN} strokeDasharray="4 4" opacity={0.5} />
              <circle cx={x(hover)} cy={y(values[hover])} r={6} fill="#fff" stroke={BROWN} strokeWidth={3} />
            </g>
          )}
        </svg>
        {hover !== null && (
          <Box
            sx={{
              position: "absolute", top: `${(y(values[hover]) / H) * 100}%`, left: `${(x(hover) / W) * 100}%`, transform: "translate(-50%, -130%)",
              bgcolor: DARK, color: "#fff", px: 1.25, py: 0.75, borderRadius: 1.5, fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", pointerEvents: "none",
            }}
          >
            {metric === "revenue" ? inr(values[hover]) : `${values[hover]} orders`}
            <Box component="span" sx={{ display: "block", fontWeight: 400, fontSize: 11, color: "#D8CABB" }}>{shortDate(daily[hover].date)}</Box>
          </Box>
        )}
      </Box>
    </Paper>
  );
}

function CategoryDonut({ categories, total }: { categories: SalesOverview["categories"]; total: number }) {
  const r = 70;
  const c = 2 * Math.PI * r;
  // Where each slice starts along the ring.
  const starts = categories.map((_, i) => categories.slice(0, i).reduce((n, x) => n + (x.share / 100) * c, 0));
  return (
    <Paper sx={{ p: 2.5, height: "100%" }}>
      <CardHeader icon={ShoppingBag} title="Sales by collection" subtitle="Share of revenue, last 30 days" />
      {categories.length === 0 ? (
        <Typography color="text.secondary">No sales yet.</Typography>
      ) : (
        <Stack direction={{ xs: "column", sm: "row", md: "column", xl: "row" }} spacing={2.5} sx={{ alignItems: "center" }}>
          <Box sx={{ position: "relative", width: 190, height: 190, flexShrink: 0 }}>
            <svg viewBox="0 0 190 190" width="190" height="190" role="img" aria-label="Revenue by collection">
              <g transform="rotate(-90 95 95)">
                {categories.map((cat, i) => (
                  <circle
                    key={cat.name}
                    cx="95"
                    cy="95"
                    r={r}
                    fill="none"
                    stroke={CATEGORY_COLOURS[i % CATEGORY_COLOURS.length]}
                    strokeWidth="30"
                    strokeDasharray={`${Math.max((cat.share / 100) * c - 2, 0)} ${c}`}
                    strokeDashoffset={-starts[i]}
                  />
                ))}
              </g>
            </svg>
            <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
              <Box>
                <Typography sx={{ fontWeight: 800, fontSize: 20 }}>{total >= 100000 ? `₹${(total / 100000).toFixed(1)}L` : inr(total)}</Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Total sales</Typography>
              </Box>
            </Box>
          </Box>
          <Stack component="ul" spacing={1.25} sx={{ listStyle: "none", p: 0, m: 0, flex: 1, width: "100%" }}>
            {categories.map((cat, i) => (
              <Stack component="li" key={cat.name} direction="row" spacing={1} sx={{ alignItems: "center", fontSize: 14 }}>
                <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: CATEGORY_COLOURS[i % CATEGORY_COLOURS.length], flexShrink: 0 }} />
                <Box sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cat.name}</Box>
                <Box sx={{ fontWeight: 700 }}>{Math.round(cat.share)}%</Box>
              </Stack>
            ))}
          </Stack>
        </Stack>
      )}
    </Paper>
  );
}

function TopProducts({ items }: { items: SalesOverview["topProducts"] }) {
  return (
    <Paper sx={{ p: 2.5, height: "100%" }}>
      <CardHeader
        icon={Package}
        title="Best-selling products"
        action={<Button component={Link} href="/admin/products" size="small" endIcon={<ArrowRight size={16} aria-hidden="true" />}>View all</Button>}
      />
      {items.length === 0 ? (
        <Typography color="text.secondary">No sales yet.</Typography>
      ) : (
        <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontSize: 14, "& th": { textAlign: "left", color: "text.secondary", fontWeight: 600, fontSize: 12, pb: 1, borderBottom: "1px solid #EFE7DD" }, "& td": { py: 1.1, borderBottom: "1px solid #F4EEE6" }, "& tr:last-of-type td": { borderBottom: 0 } }}>
          <thead>
            <tr><th scope="col">Product</th><th scope="col">Sold</th><th scope="col">Revenue</th><th scope="col">Growth</th></tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.title}>
                <td>
                  <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                    <Box sx={{ width: 34, height: 34, borderRadius: 1.5, bgcolor: "#F4ECE2", overflow: "hidden", flexShrink: 0, display: "grid", placeItems: "center", color: BROWN }}>
                      {p.imageUrl
                        ? // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        : <Package size={16} aria-hidden="true" />}
                    </Box>
                    <Box sx={{ fontWeight: 600 }}>{p.title}</Box>
                  </Stack>
                </td>
                <td>{num(p.units)}</td>
                <td>{inr(p.revenue)}</td>
                <td>
                  {p.change === null ? (
                    <Box component="span" sx={{ color: "text.secondary" }}>New</Box>
                  ) : (
                    <Box component="span" sx={{ color: p.change >= 0 ? "#1F7A4D" : "#B42318", fontWeight: 700 }}>
                      {p.change >= 0 ? "↑" : "↓"} {Math.abs(p.change).toFixed(0)}%
                    </Box>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Box>
      )}
    </Paper>
  );
}

const STATUS_STYLE: Record<OrderStatus, { bg: string; fg: string }> = {
  Delivered: { bg: "#E6F4EC", fg: "#1F7A4D" },
  Shipped: { bg: "#E8EEF9", fg: "#2D4E8A" },
  Paid: { bg: "#F4ECE2", fg: BROWN },
  "Payment pending": { bg: "#FDF1DC", fg: "#8A5A00" },
  Refunded: { bg: "#F1EFEC", fg: "#5B5048" },
  Cancelled: { bg: "#FBE9E7", fg: "#B42318" },
};

function RecentOrders({ orders }: { orders: SalesOverview["recent"] }) {
  return (
    <Paper sx={{ p: 2.5, height: "100%" }}>
      <CardHeader
        icon={Receipt}
        title="Recent orders"
        action={<Button component={Link} href="/admin/orders" size="small" endIcon={<ArrowRight size={16} aria-hidden="true" />}>View all</Button>}
      />
      {orders.length === 0 ? (
        <Typography color="text.secondary">No orders in the last 30 days.</Typography>
      ) : (
        <Stack component="ul" spacing={1.25} sx={{ listStyle: "none", p: 0, m: 0 }}>
          {orders.map((o) => (
            <Stack component="li" key={o.id} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <Box sx={{ width: 38, height: 38, borderRadius: "50%", bgcolor: "#F4ECE2", color: BROWN, display: "grid", placeItems: "center", flexShrink: 0 }}>
                <ShoppingBag size={17} aria-hidden="true" />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 14 }} aria-label={`Order ${o.name}`}>{o.name}</Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{o.items} item{o.items === 1 ? "" : "s"} · {shortDate(o.createdAt)}</Typography>
              </Box>
              <Typography sx={{ fontWeight: 700, fontSize: 14, whiteSpace: "nowrap" }}>{inr(o.total)}</Typography>
              <Chip label={o.status === "Payment pending" ? "Pending" : o.status} size="small" sx={{ bgcolor: STATUS_STYLE[o.status].bg, color: STATUS_STYLE[o.status].fg, fontWeight: 600, minWidth: 84 }} />
            </Stack>
          ))}
        </Stack>
      )}
    </Paper>
  );
}

const STATUS_ICONS: Record<StatusKey, React.ComponentType<{ size?: number }>> = {
  home: PanelsTopLeft, announcement: Megaphone, look: ImageIcon, stock: Boxes, payments: Wallet, shipping: Truck, journal: Newspaper, videos: Clapperboard,
};

/** What customers see on the website today; each tile opens the page that changes it. */
function WebsiteNow({ status }: { status: WebsiteStatus[] }) {
  return (
    <Paper sx={{ p: 2.5 }}>
      <CardHeader
        icon={PanelsTopLeft}
        title="Your website right now"
        subtitle="What customers see today. Click one to change it."
        action={<Button href="/" target="_blank" rel="noopener" size="small" endIcon={<ExternalLink size={15} aria-hidden="true" />} sx={{ flexShrink: 0 }}>View website</Button>}
      />
      <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(4, minmax(0, 1fr))" } }}>
        {status.map((s) => {
          const Icon = STATUS_ICONS[s.key];
          return (
            <Box component="li" key={s.key} sx={{ minWidth: 0 }}>
              <Box
                component={Link}
                href={s.href}
                sx={{
                  display: "flex", gap: 1.5, p: 1.5, height: "100%", borderRadius: 2.5, border: "1px solid #EFE7DD", color: "inherit", textDecoration: "none",
                  "&:hover": { bgcolor: "#FBF7F2" }, "&:focus-visible": { outline: `2px solid ${BROWN}`, outlineOffset: 2 },
                }}
              >
                <Box sx={{ width: 34, height: 34, borderRadius: 2, bgcolor: s.attention ? "#FDF1DC" : "#F4ECE2", color: s.attention ? "#8A5A00" : BROWN, display: "grid", placeItems: "center", flexShrink: 0 }}><Icon size={17} /></Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{s.label}</Typography>
                  <Typography sx={{ fontWeight: 700, fontSize: 15 }}>{s.value}</Typography>
                  <Typography sx={{ fontSize: 13, color: "text.secondary", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflowWrap: "anywhere" }}>{s.note}</Typography>
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Paper>
  );
}

export function SalesDashboard({ sales, status }: { sales: SalesOverview; status: WebsiteStatus[] }) {
  const k = sales.kpis;
  return (
    <Stack spacing={2.5}>
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(4, 1fr)" } }}>
        <KpiCard label="Total revenue" icon={IndianRupee} kpi={k.revenue} format={inr} dark />
        <KpiCard label="Orders" icon={ShoppingBag} kpi={k.orders} format={num} />
        <KpiCard label="Items sold" icon={Package} kpi={k.items} format={num} />
        <KpiCard label="Average order value" icon={Receipt} kpi={k.averageOrder} format={inr} />
      </Box>
      <WebsiteNow status={status} />
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" } }}>
        <RevenueChart daily={sales.daily} />
        <CategoryDonut categories={sales.categories} total={k.revenue.value} />
      </Box>
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "1.25fr 1fr" } }}>
        <TopProducts items={sales.topProducts} />
        <RecentOrders orders={sales.recent} />
      </Box>
    </Stack>
  );
}

/** Shown instead of sales numbers until Shopify is connected. */
export function ContentOnlyDashboard({ status, message }: { status: WebsiteStatus[]; message: React.ReactNode }) {
  return (
    <Stack spacing={2.5}>
      <Paper sx={{ p: 3, bgcolor: DARK, color: "#fff", borderColor: DARK }}>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 20, mb: 1 }}>Sales numbers appear here</Typography>
        <Typography sx={{ color: "#D8CABB" }}>{message}</Typography>
      </Paper>
      <WebsiteNow status={status} />
    </Stack>
  );
}

/** The dark "New product" button at the top right of the Dashboard. */
export function NewProductButton() {
  return (
    <Button
      component={Link}
      href="/admin/products/new"
      variant="contained"
      startIcon={<Plus size={18} aria-hidden="true" />}
      sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" }, flexShrink: 0, alignSelf: { xs: "flex-start", sm: "auto" } }}
    >
      New product
    </Button>
  );
}

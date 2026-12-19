"use client";
// Orders and Customers pages: lists in the same table style as Products, and read-only detail
// pages. Everything here is read from Shopify; changes to orders are made in Shopify Admin.
import Link from "next/link";
import {
  Alert, Box, Button, Chip, Divider, InputAdornment, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Typography,
} from "@mui/material";
import { ArrowLeft, ChevronRight, ExternalLink, Mail, MapPin, Package, Phone, Search, Truck, UserRound } from "lucide-react";
import {
  ORDER_FILTERS,
  type CustomerDetail, type CustomerSummary, type OrderDetail, type OrderFilter, type OrderStatus, type OrderSummary, type Page,
} from "@/lib/content/store";

const BROWN = "#6B4E37";
const DARK = "#241A13";
const numericId = (gid: string) => gid.split("/").pop() ?? "";
const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const date = (iso: string | null | undefined, time = false) =>
  !iso || Number.isNaN(Date.parse(iso))
    ? "—"
    : new Date(iso).toLocaleString("en-IN", {
        day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata", ...(time ? { hour: "numeric", minute: "2-digit" } : {}),
      });

const STATUS_STYLE: Record<OrderStatus, { bg: string; fg: string }> = {
  Delivered: { bg: "#E6F4EC", fg: "#1F7A4D" },
  Shipped: { bg: "#E8EEF9", fg: "#2D4E8A" },
  Paid: { bg: "#F4ECE2", fg: BROWN },
  "Payment pending": { bg: "#FDF1DC", fg: "#8A5A00" },
  Refunded: { bg: "#F1EFEC", fg: "#5B5048" },
  Cancelled: { bg: "#FBE9E7", fg: "#B42318" },
};
// Shopify's "fulfilled" means handed to the courier, so on these pages it reads "Shipped".
const statusLabel = (s: OrderStatus) => (s === "Delivered" ? "Fulfilled" : s === "Payment pending" ? "Pending" : s);

export function StatusChip({ status }: { status: OrderStatus }) {
  return <Chip label={statusLabel(status)} size="small" sx={{ fontWeight: 600, fontSize: 12, minWidth: 84, bgcolor: STATUS_STYLE[status].bg, color: STATUS_STYLE[status].fg }} />;
}

const tableSx = {
  "& th": { fontWeight: 600, fontSize: 14, borderColor: "#EFE7DD", whiteSpace: "nowrap" },
  "& td": { borderColor: "#F4EEE6", fontSize: 14 },
  "& th, & td": { px: { xs: 1, sm: 2 } },
  "& tbody tr:last-of-type td": { borderBottom: 0 },
};
const hideXs = { display: { xs: "none", sm: "table-cell" } };
const hideSm = { display: { xs: "none", md: "table-cell" } };
const hideMd = { display: { xs: "none", lg: "table-cell" } };

function ListCard({ title, count, more, search, children }: { title: string; count: number; more: boolean; search: React.ReactNode; children: React.ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ alignItems: { md: "center" }, mb: 2 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flex: 1 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: "#C9A27E", boxShadow: "0 0 0 4px #F4ECE2" }} />
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18 }}>{title}</Typography>
          <Typography sx={{ color: "text.secondary", fontSize: 14 }}>({count}{more ? "+" : ""})</Typography>
        </Stack>
        {search}
      </Stack>
      {children}
    </Paper>
  );
}

function SearchBox({ action, term, placeholder, hidden }: { action: string; term: string; placeholder: string; hidden?: Record<string, string> }) {
  return (
    <Box component="form" role="search" action={action} method="get" sx={{ display: "flex" }}>
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <TextField
        name="q"
        size="small"
        defaultValue={term}
        placeholder={placeholder}
        sx={{ minWidth: { sm: 300 }, flex: 1 }}
        slotProps={{
          htmlInput: { "aria-label": placeholder, maxLength: 80 },
          input: { startAdornment: <InputAdornment position="start"><Search size={16} aria-hidden="true" /></InputAdornment> },
        }}
      />
    </Box>
  );
}

function Pager({ base, next, after }: { base: string; next: string | null; after: string | null }) {
  if (!next && !after) return null;
  const join = base.includes("?") ? "&" : "?";
  return (
    <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", mt: 2 }}>
      {after && <Button component={Link} href={base} variant="outlined" size="small">Back to newest</Button>}
      {next && <Button component={Link} href={`${base}${join}after=${encodeURIComponent(next)}`} variant="outlined" size="small" endIcon={<ChevronRight size={16} />}>Next page</Button>}
    </Stack>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
  return (
    <Box aria-hidden="true" sx={{ width: 38, height: 38, borderRadius: "50%", bgcolor: "#F4ECE2", color: BROWN, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 13, flexShrink: 0 }}>
      {initials}
    </Box>
  );
}

// inline-block with a little padding: at least 24px tall, an easier tap on phones.
const rowLink = { display: "inline-block", py: "3px", minHeight: 24, fontWeight: 600, color: "text.primary", textDecoration: "none", "&:hover": { textDecoration: "underline" } };

// --- Orders list --------------------------------------------------------------------------

function OrdersTable({ orders, showCustomer = true }: { orders: OrderSummary[]; showCustomer?: boolean }) {
  return (
    <TableContainer sx={{ position: "relative" }}>
      <Table sx={tableSx}>
        <TableHead>
          <TableRow>
            <TableCell>Order</TableCell>
            <TableCell sx={hideSm}>Date</TableCell>
            {showCustomer && <TableCell sx={hideXs}>Customer</TableCell>}
            <TableCell sx={hideMd}>Items</TableCell>
            <TableCell sx={hideMd}>Payment</TableCell>
            <TableCell>Total</TableCell>
            <TableCell sx={hideXs}>Status</TableCell>
            <TableCell align="right"><Box component="span" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>Open</Box></TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {orders.map((o) => {
            const href = `/admin/orders/${numericId(o.id)}`;
            return (
              <TableRow key={o.id} hover>
                <TableCell sx={{ py: 1.5 }}>
                  <Box component={Link} href={href} sx={rowLink}>{o.name}</Box>
                  <Typography sx={{ fontSize: 12, color: "text.secondary", display: { md: "none" } }}>{date(o.createdAt)}{showCustomer && o.customer ? ` · ${o.customer.name}` : ""}</Typography>
                  <Box sx={{ display: { sm: "none" }, mt: 0.5 }}><StatusChip status={o.status} /></Box>
                </TableCell>
                <TableCell sx={{ ...hideSm, color: "text.secondary", whiteSpace: "nowrap" }}>{date(o.createdAt, true)}</TableCell>
                {showCustomer && <TableCell sx={hideXs}>{o.customer?.name ?? <Box component="span" sx={{ color: "text.secondary" }}>No customer</Box>}</TableCell>}
                <TableCell sx={{ ...hideMd, color: "text.secondary" }}>{o.items}</TableCell>
                <TableCell sx={{ ...hideMd, color: "text.secondary" }}>{o.payment === "Other" ? "—" : o.payment}</TableCell>
                <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{inr(o.total)}</TableCell>
                <TableCell sx={hideXs}><StatusChip status={o.status} /></TableCell>
                <TableCell align="right">
                  <Button component={Link} href={href} size="small" aria-label={`Open order ${o.name}`} sx={{ minWidth: 0, bgcolor: "#F4ECE2", borderRadius: 999, px: 1, "&:hover": { bgcolor: "#EADCCB" } }}>
                    <ChevronRight size={18} />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function OrdersView({ page, term, filter, after, error }: { page: Page<OrderSummary> | null; term: string; filter: OrderFilter; after: string | null; error?: string }) {
  const qs = (f: OrderFilter) => {
    const p = new URLSearchParams();
    if (f !== "all") p.set("status", f);
    if (term) p.set("q", term);
    const s = p.toString();
    return s ? `/admin/orders?${s}` : "/admin/orders";
  };
  return (
    <ListCard
      title={ORDER_FILTERS[filter].label === "All" ? "All orders" : `${ORDER_FILTERS[filter].label} orders`}
      count={page?.items.length ?? 0}
      more={!!page?.next}
      search={<SearchBox action="/admin/orders" term={term} placeholder="Search by order number or customer" hidden={filter !== "all" ? { status: filter } : undefined} />}
    >
      <Stack direction="row" sx={{ mb: 2, flexWrap: "wrap", gap: 1 }} role="group" aria-label="Filter orders">
        {(Object.keys(ORDER_FILTERS) as OrderFilter[]).map((f) => (
          <Chip
            key={f}
            component={Link}
            href={qs(f)}
            clickable
            label={ORDER_FILTERS[f].label}
            aria-current={filter === f ? "page" : undefined}
            sx={{ fontWeight: 600, bgcolor: filter === f ? DARK : "#F4ECE2", color: filter === f ? "#fff" : "text.primary", "&:hover": { bgcolor: filter === f ? "#3A2B20" : "#EADCCB" } }}
          />
        ))}
      </Stack>
      {error ? (
        <Alert severity="error">{error}</Alert>
      ) : !page || page.items.length === 0 ? (
        <Alert severity="info">{term ? `No order matches “${term}”.` : "No orders here yet."}</Alert>
      ) : (
        <>
          <OrdersTable orders={page.items} />
          <Pager base={qs(filter)} next={page.next} after={after} />
        </>
      )}
      <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 2 }}>
        Orders are read from Shopify. To ship, refund or cancel an order, open it in Shopify Admin.
      </Typography>
    </ListCard>
  );
}

// --- Order details ------------------------------------------------------------------------

function Section({ title, icon: Icon, children, action }: { title: string; icon: React.ComponentType<{ size?: number }>; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mb: 1.5 }}>
        <Box sx={{ width: 32, height: 32, borderRadius: 2, bgcolor: "#F4ECE2", color: BROWN, display: "grid", placeItems: "center" }}><Icon size={16} /></Box>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 16, flex: 1 }}>{title}</Typography>
        {action}
      </Stack>
      {children}
    </Paper>
  );
}

function Address({ a }: { a: { name: string; lines: string[]; phone: string } }) {
  return (
    <Box component="address" sx={{ fontStyle: "normal", fontSize: 14, lineHeight: 1.6 }}>
      {a.name && <Box sx={{ fontWeight: 600 }}>{a.name}</Box>}
      {a.lines.map((l) => <Box key={l}>{l}</Box>)}
      {a.phone && <Box sx={{ color: "text.secondary" }}>{a.phone}</Box>}
    </Box>
  );
}

function DetailHeader({ back, backLabel, title, subtitle, chip, shopifyPath, shop }: {
  back: string; backLabel: string; title: string; subtitle: string; chip?: React.ReactNode; shopifyPath: string; shop: string | null;
}) {
  return (
    <Paper sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
      <Button component={Link} href={back} aria-label={backLabel} sx={{ minWidth: 0, p: 1, border: "1px solid #EAE2D7", borderRadius: 2.5, color: "text.primary" }}>
        <ArrowLeft size={18} />
      </Button>
      <Box sx={{ flex: "1 1 200px", minWidth: 0 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Typography component="h1" sx={{ fontWeight: 700, fontSize: 20 }}>{title}</Typography>
          {chip}
        </Stack>
        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{subtitle}</Typography>
      </Box>
      {shop && (
        <Button href={`https://admin.shopify.com/store/${shop}${shopifyPath}`} target="_blank" rel="noreferrer" variant="outlined" endIcon={<ExternalLink size={16} aria-hidden="true" />} sx={{ borderColor: "#D9CBBB", color: "text.primary" }}>
          Open in Shopify
        </Button>
      )}
    </Paper>
  );
}

const CANCEL_REASON: Record<string, string> = { CUSTOMER: "Customer changed their mind", DECLINED: "Payment declined", FRAUD: "Fraud", INVENTORY: "Out of stock", STAFF: "Staff error", OTHER: "Other" };

export function OrderView({ order, shop }: { order: OrderDetail; shop: string | null }) {
  const m = order.money;
  const row = (label: string, value: string, bold?: boolean) => (
    <Stack direction="row" sx={{ justifyContent: "space-between", fontSize: 14, py: 0.5, fontWeight: bold ? 700 : 400 }}>
      <span>{label}</span><span>{value}</span>
    </Stack>
  );
  return (
    <>
      <DetailHeader
        back="/admin/orders"
        backLabel="Back to orders"
        title={`Order ${order.name}`}
        subtitle={`Placed ${date(order.createdAt, true)} · ${order.payment === "COD" ? "Cash on delivery" : order.payment === "Online" ? "Paid online" : "Payment method not recorded"}`}
        chip={<StatusChip status={order.status} />}
        shopifyPath={`/orders/${numericId(order.id)}`}
        shop={shop}
      />
      {order.cancelReason && <Alert severity="error" sx={{ mb: 2.5 }}>This order was cancelled. Reason: {CANCEL_REASON[order.cancelReason] ?? order.cancelReason}.</Alert>}
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" }, alignItems: "start" }}>
        <Stack spacing={2.5}>
          <Section title={`Items (${order.items})`} icon={Package}>
            <Stack divider={<Divider sx={{ borderColor: "#F4EEE6" }} />}>
              {order.lines.map((l, i) => (
                <Stack key={i} direction="row" spacing={1.5} sx={{ alignItems: "center", py: 1.25 }}>
                  <Box sx={{ width: 52, height: 52, borderRadius: "10px", overflow: "hidden", bgcolor: "#F4ECE2", display: "grid", placeItems: "center", color: BROWN, flexShrink: 0 }}>
                    {l.imageUrl
                      ? // eslint-disable-next-line @next/next/no-img-element
                        <img src={l.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : <Package size={18} aria-hidden="true" />}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    {l.productId
                      ? <Box component={Link} href={`/admin/products/${numericId(l.productId)}`} sx={rowLink}>{l.title}</Box>
                      : <Box sx={{ fontWeight: 600 }}>{l.title}</Box>}
                    <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                      {[l.variant && `Size/variant: ${l.variant}`, l.sku && `SKU ${l.sku}`].filter(Boolean).join(" · ") || "—"}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontSize: 14, color: "text.secondary", whiteSpace: "nowrap" }}>{inr(l.unitPrice)} × {l.quantity}</Typography>
                  <Typography sx={{ fontSize: 14, fontWeight: 700, minWidth: 80, textAlign: "right" }}>{inr(l.total)}</Typography>
                </Stack>
              ))}
            </Stack>
          </Section>
          <Section title="Payment" icon={Package}>
            {row("Subtotal", inr(m.subtotal))}
            {m.discounts > 0 && row("Discounts", `− ${inr(m.discounts)}`)}
            {row("Shipping", m.shipping > 0 ? inr(m.shipping) : "Free")}
            {m.tax > 0 && row("Tax", inr(m.tax))}
            {m.refunded > 0 && row("Refunded", `− ${inr(m.refunded)}`)}
            <Divider sx={{ my: 1, borderColor: "#EFE7DD" }} />
            {row(m.refunded > 0 ? "Total after refunds" : "Total", inr(m.total), true)}
            {order.refunds.map((r, i) => (
              <Typography key={i} sx={{ fontSize: 13, color: "text.secondary", mt: 1 }}>Refund of {inr(r.amount)} on {date(r.createdAt)}{r.note ? `: ${r.note}` : ""}</Typography>
            ))}
          </Section>
          <Section title="Shipping" icon={Truck}>
            {order.shipments.length === 0 ? (
              <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
                {order.status === "Cancelled" ? "Not shipped." : "Not shipped yet. When the print partner (Unitee) or the team ships it in Shopify, the courier and tracking number show here."}
              </Typography>
            ) : (
              order.shipments.map((s, i) => (
                <Stack key={i} direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", fontSize: 14, py: 0.5 }}>
                  <Box sx={{ fontWeight: 600 }}>{s.company || "Courier"}</Box>
                  <Box sx={{ color: "text.secondary" }}>{s.number ? `· ${s.number}` : "· no tracking number"}</Box>
                  <Box sx={{ color: "text.secondary" }}>· shipped {date(s.createdAt)}</Box>
                  {s.url && /^https:\/\//.test(s.url) && <Button href={s.url} target="_blank" rel="noreferrer" size="small" endIcon={<ExternalLink size={14} aria-hidden="true" />}>Track</Button>}
                </Stack>
              ))
            )}
          </Section>
        </Stack>
        <Stack spacing={2.5}>
          <Section title="Customer" icon={UserRound}>
            {!order.customer ? (
              <Typography sx={{ fontSize: 14, color: "text.secondary" }}>No customer on this order.</Typography>
            ) : (
              <Stack spacing={1}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                  <Avatar name={order.customer.name} />
                  <Box>
                    {order.customer.id
                      ? <Box component={Link} href={`/admin/customers/${numericId(order.customer.id)}`} sx={rowLink}>{order.customer.name}</Box>
                      : <Box sx={{ fontWeight: 600 }}>{order.customer.name}</Box>}
                    {order.contact && <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{order.contact.orders} order{order.contact.orders === 1 ? "" : "s"} in total</Typography>}
                  </Box>
                </Stack>
                {order.contact?.email && <Stack direction="row" spacing={1} sx={{ alignItems: "center", fontSize: 14 }}><Mail size={15} aria-hidden="true" /><Box component="a" href={`mailto:${order.contact.email}`} sx={{ color: "inherit", wordBreak: "break-all" }}>{order.contact.email}</Box></Stack>}
                {order.contact?.phone && <Stack direction="row" spacing={1} sx={{ alignItems: "center", fontSize: 14 }}><Phone size={15} aria-hidden="true" /><Box component="a" href={`tel:${order.contact.phone.replace(/\s/g, "")}`} sx={{ color: "inherit" }}>{order.contact.phone}</Box></Stack>}
              </Stack>
            )}
          </Section>
          <Section title="Delivery address" icon={MapPin}>
            {order.shippingAddress ? <Address a={order.shippingAddress} /> : <Typography sx={{ fontSize: 14, color: "text.secondary" }}>No delivery address.</Typography>}
          </Section>
          {(order.note || order.tags.length > 0) && (
            <Section title="Notes and tags" icon={Package}>
              {order.note && <Typography sx={{ fontSize: 14, mb: 1, whiteSpace: "pre-wrap" }}>{order.note}</Typography>}
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75 }}>{order.tags.map((t) => <Chip key={t} label={t} size="small" />)}</Stack>
            </Section>
          )}
        </Stack>
      </Box>
    </>
  );
}

// --- Customers ----------------------------------------------------------------------------

export function CustomersView({ page, term, after, error }: { page: Page<CustomerSummary> | null; term: string; after: string | null; error?: string }) {
  const base = term ? `/admin/customers?q=${encodeURIComponent(term)}` : "/admin/customers";
  return (
    <ListCard title="All customers" count={page?.items.length ?? 0} more={!!page?.next} search={<SearchBox action="/admin/customers" term={term} placeholder="Search by name, email or phone" />}>
      {error ? (
        <Alert severity="error">{error}</Alert>
      ) : !page || page.items.length === 0 ? (
        <Alert severity="info">{term ? `No customer matches “${term}”.` : "No customers yet."}</Alert>
      ) : (
        <>
          <TableContainer sx={{ position: "relative" }}>
            <Table sx={tableSx}>
              <TableHead>
                <TableRow>
                  <TableCell>Customer</TableCell>
                  <TableCell sx={hideMd}>Phone</TableCell>
                  <TableCell sx={hideMd}>City</TableCell>
                  <TableCell sx={hideXs}>Orders</TableCell>
                  <TableCell>Spent</TableCell>
                  <TableCell sx={hideSm}>Last order</TableCell>
                  <TableCell align="right"><Box component="span" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>Open</Box></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {page.items.map((c) => {
                  const href = `/admin/customers/${numericId(c.id)}`;
                  return (
                    <TableRow key={c.id} hover>
                      <TableCell sx={{ py: 1.5 }}>
                        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                          <Avatar name={c.name} />
                          <Box sx={{ minWidth: 0 }}>
                            <Box component={Link} href={href} sx={rowLink}>{c.name}</Box>
                            <Typography sx={{ fontSize: 12, color: "text.secondary", wordBreak: "break-all" }}>{c.email || "No email"}</Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ ...hideMd, color: "text.secondary", whiteSpace: "nowrap" }}>{c.phone || "—"}</TableCell>
                      <TableCell sx={{ ...hideMd, color: "text.secondary" }}>{c.city || "—"}</TableCell>
                      <TableCell sx={hideXs}>{c.orders}</TableCell>
                      <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{inr(c.spent)}</TableCell>
                      <TableCell sx={{ ...hideSm, color: "text.secondary", whiteSpace: "nowrap" }}>{date(c.lastOrderAt)}</TableCell>
                      <TableCell align="right">
                        <Button component={Link} href={href} size="small" aria-label={`Open ${c.name}`} sx={{ minWidth: 0, bgcolor: "#F4ECE2", borderRadius: 999, px: 1, "&:hover": { bgcolor: "#EADCCB" } }}>
                          <ChevronRight size={18} />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          <Pager base={base} next={page.next} after={after} />
        </>
      )}
      <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 2 }}>
        Customer details are private. Only people signed in to this dashboard can see them; don&apos;t share screenshots outside the team.
      </Typography>
    </ListCard>
  );
}

export function CustomerView({ customer, shop }: { customer: CustomerDetail; shop: string | null }) {
  const avg = customer.orders ? customer.spent / customer.orders : 0;
  const stat = (label: string, value: string) => (
    <Paper sx={{ p: 2 }}>
      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{label}</Typography>
      <Typography sx={{ fontWeight: 800, fontSize: 22 }}>{value}</Typography>
    </Paper>
  );
  return (
    <>
      <DetailHeader
        back="/admin/customers"
        backLabel="Back to customers"
        title={customer.name}
        subtitle={`Customer since ${date(customer.createdAt)}`}
        shopifyPath={`/customers/${numericId(customer.id)}`}
        shop={shop}
      />
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, mb: 2.5 }}>
        {stat("Orders", String(customer.orders))}
        {stat("Total spent", inr(customer.spent))}
        {stat("Average order", inr(Math.round(avg)))}
        {stat("Last order", date(customer.lastOrderAt))}
      </Box>
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" }, alignItems: "start" }}>
        <Section title="Orders" icon={Package}>
          {customer.recentOrders.length === 0
            ? <Typography sx={{ fontSize: 14, color: "text.secondary" }}>No orders yet.</Typography>
            : <OrdersTable orders={customer.recentOrders} showCustomer={false} />}
          {customer.orders > customer.recentOrders.length && (
            <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 1 }}>Showing the latest {customer.recentOrders.length}.</Typography>
          )}
        </Section>
        <Stack spacing={2.5}>
          <Section title="Contact" icon={UserRound}>
            <Stack spacing={1} sx={{ fontSize: 14 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}><Mail size={15} aria-hidden="true" />{customer.email ? <Box component="a" href={`mailto:${customer.email}`} sx={{ color: "inherit", wordBreak: "break-all" }}>{customer.email}</Box> : <span>No email</span>}</Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}><Phone size={15} aria-hidden="true" />{customer.phone ? <Box component="a" href={`tel:${customer.phone.replace(/\s/g, "")}`} sx={{ color: "inherit" }}>{customer.phone}</Box> : <span>No phone</span>}</Stack>
            </Stack>
          </Section>
          <Section title="Default address" icon={MapPin}>
            {customer.address ? <Address a={customer.address} /> : <Typography sx={{ fontSize: 14, color: "text.secondary" }}>No address saved.</Typography>}
          </Section>
          {(customer.note || customer.tags.length > 0) && (
            <Section title="Notes and tags" icon={Package}>
              {customer.note && <Typography sx={{ fontSize: 14, mb: 1, whiteSpace: "pre-wrap" }}>{customer.note}</Typography>}
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75 }}>{customer.tags.map((t) => <Chip key={t} label={t} size="small" />)}</Stack>
            </Section>
          )}
        </Stack>
      </Box>
    </>
  );
}

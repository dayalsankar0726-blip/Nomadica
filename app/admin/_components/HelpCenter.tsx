"use client";
// Help Center: short how-to answers for the store team, grouped by task.
import Link from "next/link";
import { Accordion, AccordionDetails, AccordionSummary, Box, Paper, Stack, Typography } from "@mui/material";
import { ChevronDown } from "lucide-react";

type Topic = { q: string; a: React.ReactNode };
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Box component={Link} href={href} sx={{ color: "#6B4E37", fontWeight: 600 }}>{children}</Box>
);

const GROUPS: { title: string; topics: Topic[] }[] = [
  {
    title: "Products",
    topics: [
      { q: "How do I add a product?", a: <>Go to <A href="/admin/products/new">Products → New product</A>. Add at least one photo (the first is the cover), the name, price and description. On the <b>Sizes, colours &amp; stock</b> tab set the sizes and stock. Press <b>Save draft</b> to finish later, or <b>Publish</b> to put it on sale.</> },
      { q: "How do I put a product on sale?", a: <>Open the product and type a percentage in <b>Discount</b>. Customers see the old price crossed out. Empty the box to end the sale.</> },
      { q: "How do I hide a product without deleting it?", a: <>In <A href="/admin/products">Products</A>, click <b>⋯</b> on the row and choose <b>Hide from website</b>. Choose <b>Show on website</b> to bring it back.</> },
      { q: "How do I update stock?", a: <>Go to <A href="/admin/inventory">Inventory</A>, press <b>Update stock</b> on the product, type the new numbers and press <b>Save stock</b>. The <b>Out of stock</b> filter lists everything that has run out.</> },
      { q: "What happens on the website when a product runs out?", a: <>You choose at the top of <A href="/admin/inventory">Inventory</A>: show it faded with a <b>Sold out</b> label, or hide it until it’s back in stock.</> },
      { q: "Why can't I change sizes on some products?", a: <>Products from the print-on-demand app (Unitee) are linked to printing, so sizes, colours and SKUs are changed in Unitee. Price, photos, description and stock can still be changed here.</> },
    ],
  },
  {
    title: "Orders and customers",
    topics: [
      { q: "Where do I see new orders?", a: <>In <A href="/admin/orders">Orders</A>. Use <b>To ship</b> to see what still needs sending, and <b>Payment pending</b> for cash-on-delivery orders not yet paid.</> },
      { q: "How do I ship, refund or cancel an order?", a: <>Open the order and click <b>Open in Shopify</b>. Shipping, refunds and cancellations are done in Shopify Admin, where the money and couriers are handled. The change shows here straight away.</> },
      { q: "How do I find a customer?", a: <>In <A href="/admin/customers">Customers</A>, search by name, email or phone. Open a customer to see their orders and address.</> },
      { q: "Is customer information safe here?", a: <>Only people with a dashboard login can see it, and it&apos;s read fresh from Shopify each time, not stored. Don&apos;t share screenshots of customer details outside the team.</> },
    ],
  },
  {
    title: "Website",
    topics: [
      { q: "How do I change the home page banner?", a: <>Go to <A href="/admin/home-page">Website pages → Home</A>, click <b>Edit</b> on <b>Hero slideshow</b>, upload a new image (2000 × 695 px works best) and press <b>Save</b>. The website updates straight away.</> },
      { q: "How do I add or reorder home page sections?", a: <>On <A href="/admin/home-page">Website pages → Home</A>, drag a section by its handle to move it, use <b>Hide</b> to take it off for a while, or <b>+ Add section</b> for a new one.</> },
      { q: "How do I write a Journal article?", a: <>Go to <A href="/admin/articles/new">Journal → New article</A>. Add a cover image, a title and the story, then press <b>Publish</b> (or <b>Save draft</b> to finish later). It appears on the website&apos;s Journal page. Use the switch in the list to hide or show an article.</> },
      { q: "How do I add a travel video?", a: <>Go to <A href="/admin/videos">Inspiration</A>, paste a YouTube link, add a title and save.</> },
      { q: "Which collections show on the home page?", a: <>Edit the <b>Collections</b> section on <A href="/admin/home-page">Website pages → Home</A> and choose them. Manage the collections themselves in <A href="/admin/collections">Collections</A>.</> },
    ],
  },
  {
    title: "Account",
    topics: [
      { q: "How do I change my password?", a: <>Go to <A href="/admin/settings">Settings</A> and click <b>Change password</b>. Forgot it? On the sign-in page, click <b>Forgot password</b>.</> },
      { q: "How do I give someone access?", a: <>Owners go to <A href="/admin/users">People</A>, add the person&apos;s email and a temporary password, and send that password to them privately.</> },
    ],
  },
];

export function HelpCenter() {
  return (
    <Stack spacing={2.5}>
      {GROUPS.map((g) => (
        <Paper key={g.title} sx={{ p: { xs: 1.5, sm: 2 } }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17, px: 1, py: 1 }}>{g.title}</Typography>
          {g.topics.map((t) => (
            <Accordion key={t.q} disableGutters elevation={0} sx={{ "&:before": { display: "none" }, borderTop: "1px solid #F4EEE6", bgcolor: "transparent" }}>
              <AccordionSummary expandIcon={<ChevronDown size={18} />} sx={{ px: 1, fontWeight: 600 }}>{t.q}</AccordionSummary>
              <AccordionDetails sx={{ px: 1, pt: 0, color: "text.secondary", fontSize: 15, lineHeight: 1.7 }}>{t.a}</AccordionDetails>
            </Accordion>
          ))}
        </Paper>
      ))}
    </Stack>
  );
}

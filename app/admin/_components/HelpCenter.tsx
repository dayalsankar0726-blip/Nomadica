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
    title: "What this dashboard controls",
    topics: [
      { q: "What can I change on the website from here?", a: <>Products, stock and collections; the home page; Journal articles; Inspiration videos; the About, help and policy pages; footer links; logos, banners and the announcement bar; shipping, returns, contact details and cash on delivery. The <A href="/admin">Dashboard</A> shows what is on now.</> },
      { q: "What is still done somewhere else?", a: <>Shipping, refunding and cancelling orders, and discount codes, are done in Shopify Admin. Colours, fonts, the checkout steps and the online payment setup are part of the website&apos;s code, so ask your developer.</> },
      { q: "When do customers see my changes?", a: <>Straight after you press <b>Save</b> or <b>Publish</b>. If the page was already open, refresh it.</> },
      { q: "Who can change what?", a: <>Editors can change products, stock, pages, footer links, logos and banners. Only owners can change <A href="/admin/website-details">Website details</A> (shipping, returns, payments, contact) and the policy pages, delete things, and add or remove people.</> },
    ],
  },
  {
    title: "Products",
    topics: [
      { q: "How do I add a product?", a: <>Go to <A href="/admin/products/new">Products → New product</A>. Add at least one photo (the first is the cover), the name, price and description. On the <b>Sizes, colours &amp; stock</b> tab choose the sizes, size chart, colours and stock. Press <b>Save draft</b> to finish later, or <b>Publish</b> when it’s ready. Then select it on the pages where customers should see it (see “How do I show a product on the website?”).</> },
      { q: "How do I sell a product in several colours?", a: <>Open the product, go to <b>Sizes, colours &amp; stock</b> and add each colour. Click its circle to change the shade, and <b>Choose photos</b> to pick the pictures customers see for that colour. Then fill in the stock for each size and colour.</> },
      { q: "What if a colour doesn’t come in every size?", a: <>On the product’s <b>Sizes, colours &amp; stock</b> tab, untick the size under that colour, for example L under Red. Customers who choose Red won’t see L; the other colours keep it. If the size has only run out for now, leave it ticked and set its stock to 0: it then shows as sold out.</> },
      { q: "How do I add a size chart?", a: <>Make it once in <A href="/admin/size-charts">Size charts</A>, then choose it on the product’s <b>Sizes, colours &amp; stock</b> tab. T-shirts get the T-shirt chart until you choose another.</> },
      { q: "How do I show “Only 3 left”?", a: <>On the product’s <b>Sizes, colours &amp; stock</b> tab, type the number in <b>Only … left</b> under the colour, for example 3 under Red. A product without colours has one <b>Limited quantity</b> box. The number stays the same until you change it, even when some are sold. Empty the box to remove the message.</> },
      { q: "How do I show a product on the website?", a: <>Tick it on the page where it should appear: <A href="/admin/shop/shop-all">Shop All</A>, <A href="/admin/shop/new-arrivals">New Arrivals</A> or <A href="/admin/shop/best-sellers">Best Sellers</A>, then press <b>Save</b>. To change a product from there, press <b>Edit</b> next to it. For Home, choose it in a Products section. Once you have saved Shop All for the first time, a product that isn’t selected on any page is hidden from customers completely.</> },
      { q: "Why can't customers see my new product?", a: <>Look at <b>Shown on</b> in <A href="/admin/products">Products</A>. “Not selected on any page” means nobody can see it yet. Also check that it is published and <b>On website</b> is on.</> },
      { q: "How do I put a product on sale?", a: <>Open the product and type a percentage in <b>Discount</b>. Customers see the old price crossed out. Empty the box to end the sale.</> },
      { q: "How do I hide a product without deleting it?", a: <>In <A href="/admin/products">Products</A>, switch off <b>On website</b> on its row. Switch it on to bring it back.</> },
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
      { q: "How do I add or reorder home page sections?", a: <>On <A href="/admin/home-page">Website pages → Home</A>, drag a section by its handle to move it, use the <b>Show</b> switch to take it off for a while, or <b>+ Add section</b> for a new one.</> },
      { q: "Why don’t New Arrivals or Bestsellers show on the home page?", a: <>Those rows appear only after you select products in <A href="/admin/shop/new-arrivals">New Arrivals</A> or <A href="/admin/shop/best-sellers">Best Sellers</A>.</> },
      { q: "How do I add products to the home page?", a: <>On <A href="/admin/home-page">Home</A>, press <b>+ Add section</b> and choose <b>Products</b>. Pick a model and how many products it holds, then select exactly that many. <b>Save</b> puts it on the website; <b>Save as draft</b> keeps it for later.</> },
      { q: "How do I write a Journal article?", a: <>Go to <A href="/admin/articles/new">Journal → New article</A>. Add a cover image, a title and the story, then press <b>Publish</b> (or <b>Save draft</b> to finish later). It appears on the website&apos;s Journal page. Use the switch in the list to hide or show an article.</> },
      { q: "How do I add a travel video?", a: <>Go to <A href="/admin/videos">Inspiration</A>, paste a YouTube link, add a title and save.</> },
      { q: "Which collections show on the home page?", a: <>Edit the <b>Collections</b> section on <A href="/admin/home-page">Website pages → Home</A> and choose them. Manage the collections themselves in <A href="/admin/collections">Collections</A>.</> },
    ],
  },
  {
    title: "Website settings",
    topics: [
      { q: "How do I change the logo or the picture at the top of a page?", a: <>Go to <A href="/admin/appearance">Logo &amp; banners</A>, open the page you want, upload a picture or change the text, then press <b>Save</b>. <b>Use original</b> puts the first picture back.</> },
      { q: "How do I change the text under the footer logo or the badges on product pages?", a: <>In <A href="/admin/appearance">Logo &amp; banners</A>, under <b>Footer &amp; product page texts</b>. Empty a box to hide that text.</> },
      { q: "How do I show an offer at the top of the website?", a: <>In <A href="/admin/appearance">Logo &amp; banners</A>, switch on <b>Show the announcement bar</b>, write your message, add a link if you want one, and press <b>Save</b>.</> },
      { q: "How do I change the footer links?", a: <>Go to <A href="/admin/settings/footer-links">Settings → Footer links</A>, change the names or links, then press <b>Save footer links</b>. The header menu (Home, Shop, Journal, Inspiration, About) is fixed.</> },
      { q: "How do I change the FAQ, shipping, return or privacy pages?", a: <>Go to <A href="/admin/pages">Settings → Help &amp; policy pages</A>, open the page, edit the text and press <b>Save</b>. Only an owner can change the policy pages.</> },
      { q: "How do I change the shipping fee, return days or contact details?", a: <>Go to <A href="/admin/website-details">Website details</A>. A change there shows on every page that mentions it. Only an owner can do this.</> },
      { q: "How do I stop cash on delivery?", a: <>In <A href="/admin/website-details">Website details</A>, switch off <b>Offer cash on delivery</b> and save. Only an owner can do this.</> },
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

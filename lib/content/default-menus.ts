// lib/content/default-menus.ts
//
// The website's header menu, which is fixed, and its built-in footer links. The footer shows these
// whenever the one saved from the dashboard (Shopify Navigation: "footer") can't be used: Shopify
// isn't connected, the menu doesn't exist yet, or Shopify can't be reached. Client-safe.

/** One link in a menu. In the header, `items` is a dropdown; in the footer, a column's links. */
export type SiteMenuItem = { title: string; url: string; items: SiteMenuItem[] };

export type SiteMenus = { header: SiteMenuItem[]; footer: SiteMenuItem[] };

/** Limits the dashboard enforces (Shopify allows 3 levels; the site uses 2). */
export const MENU_LIMITS = { items: 12, title: 60 } as const;

const link = (title: string, url: string, items: SiteMenuItem[] = []): SiteMenuItem => ({ title, url, items });

export const DEFAULT_HEADER_MENU: SiteMenuItem[] = [
  link("HOME", "/"),
  link("SHOP", "/shop", [
    link("Shop All", "/shop"),
    link("New Arrivals", "/shop/new-arrivals"),
    link("Best Sellers", "/shop/best-sellers"),
    link("Collections", "/shop/collections"),
  ]),
  link("JOURNAL", "/journal"),
  link("INSPIRATION", "/brand/story"),
  link("ABOUT", "/brand/about"),
];

/** Footer columns: each top-level item is a column title, its `items` are the column's links. */
export const DEFAULT_FOOTER_MENU: SiteMenuItem[] = [
  link("Shop", "/shop", [
    link("Shop All", "/shop"),
    link("New Arrivals", "/shop/new-arrivals"),
    link("Best Sellers", "/shop/best-sellers"),
    link("Destination", "/collections/destination-collection"),
    link("Wildlife & Safari", "/collections/wildlife-and-safari"),
    link("Adventure & Trekking", "/collections/adventure-and-trekking-collections"),
    link("Travel Quotes", "/collections/travel-quotes"),
    link("Beach Vibes", "/collections/beach-vibes"),
  ]),
  link("Help", "/support", [
    link("Help Centre", "/support"),
    link("Contact Us", "/support/contact"),
    link("FAQ", "/support/faq"),
    link("Track Your Order", "/order-tracking"),
    link("Shipping Policy", "/support/shipping-policy"),
    link("Returns & Exchanges", "/support/return-policy"),
  ]),
  link("Company", "/brand/about", [
    link("About Nomadica", "/brand/about"),
    link("Travel Inspiration", "/brand/story"),
    link("Journal", "/journal"),
    link("My Account", "/account/profile"),
  ]),
];

export const DEFAULT_MENUS: SiteMenus = { header: DEFAULT_HEADER_MENU, footer: DEFAULT_FOOTER_MENU };

/** Legal links under the footer. Fixed on purpose: these pages must always be reachable. */
export const FOOTER_LEGAL_LINKS: { title: string; url: string }[] = [
  { title: "Privacy Policy", url: "/support/privacy-policy" },
  { title: "Terms & Conditions", url: "/support/terms" },
];

/** Extra links at the bottom of the mobile menu (desktop has them in the footer). Fixed. */
export const MOBILE_HELP_LINKS: { title: string; url: string }[] = [
  { title: "Track Order", url: "/order-tracking" },
  { title: "Help & FAQ", url: "/support/faq" },
  { title: "Contact Us", url: "/support/contact" },
];

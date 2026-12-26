import { beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.fn();
let connected = true;
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T>(fn: T) => fn }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/shopify/admin", () => ({ getAdminClient: () => (connected ? { request } : null) }));

const {
  toSiteHref, mapShopifyPath, getSiteMenus, writeSiteMenus, SITE_MENUS_SCHEMA, friendlyShopifyError,
} = await import("@/lib/shopify/menus");
const { DEFAULT_MENUS } = await import("@/lib/content/default-menus");

const SHOP = "nomadica-test.myshopify.com";
const item = (title: string, url: string | null, items: unknown[] = []) => ({ title, url, items });
const menusResponse = (nodes: unknown[]) => ({ shop: { myshopifyDomain: SHOP, primaryDomain: { host: "www.nomadica.in" } }, menus: { nodes } });

beforeEach(() => {
  request.mockReset();
  connected = true;
});

describe("toSiteHref: Shopify links become links on this site", () => {
  it.each([
    [`https://${SHOP}/collections/beach-vibes`, "/collections/beach-vibes"],
    [`https://${SHOP}/collections/all`, "/shop"],
    [`https://${SHOP}/collections`, "/shop/collections"],
    [`https://${SHOP}/products/tee`, "/products/tee"],
    [`https://${SHOP}/collections/beach-vibes/products/tee`, "/products/tee"],
    [`https://${SHOP}/blogs/news`, "/journal"],
    [`https://${SHOP}/blogs/news/first-trip`, "/journal/first-trip"],
    [`https://${SHOP}/pages/about`, "/brand/about"],
    [`https://${SHOP}/pages/sustainability`, "/brand/sustainability"],
    [`https://${SHOP}/pages/faq`, "/support/faq"],
    [`https://${SHOP}/pages/contact`, "/support/contact"],
    [`https://${SHOP}/policies/privacy-policy`, "/support/privacy-policy"],
    [`https://${SHOP}/policies/refund-policy`, "/support/return-policy"],
    [`https://${SHOP}/policies/shipping-policy`, "/support/shipping-policy"],
    [`https://${SHOP}/policies/terms-of-service`, "/support/terms"],
    [`https://${SHOP}/`, "/"],
    [`https://${SHOP}/search?q=tee`, "/shop/search?q=tee"],
    ["https://www.nomadica.in/shop/new-arrivals", "/shop/new-arrivals"],
    ["/shop", "/shop"],
    ["/collections/all", "/shop"],
    ["https://instagram.com/nomadica", "https://instagram.com/nomadica"],
  ])("%s → %s", (url, expected) => {
    expect(toSiteHref(url, [SHOP])).toBe(expected);
  });

  it.each(["", null, "javascript:alert(1)", "http://evil.example/x", "//evil.example", "/\\evil", "not a url"])("refuses %s", (url) => {
    expect(toSiteHref(url, [SHOP])).toBeNull();
  });

  it("keeps on-site paths it doesn't know", () => {
    expect(mapShopifyPath("/order-tracking")).toBe("/order-tracking");
  });
});

describe("getSiteMenus", () => {
  it("reads the header and footer from Shopify", async () => {
    request.mockResolvedValue(menusResponse([
      { id: "1", handle: "main-menu", title: "Main menu", items: [
        item("HOME", `https://${SHOP}/`),
        item("SHOP", `https://${SHOP}/collections/all`, [item("Beach", `https://${SHOP}/collections/beach-vibes`)]),
        item("Bad", "javascript:alert(1)"),
      ] },
      { id: "2", handle: "footer", title: "Footer", items: [
        item("Help", "/support", [item("FAQ", `https://${SHOP}/pages/faq`)]),
        item("Journal", `https://${SHOP}/blogs/news`),
      ] },
    ]));
    const menus = await getSiteMenus();
    expect(menus.header).toEqual([
      { title: "HOME", url: "/", items: [] },
      { title: "SHOP", url: "/shop", items: [{ title: "Beach", url: "/collections/beach-vibes", items: [] }] },
    ]);
    expect(menus.footer).toEqual([
      { title: "Help", url: "/support", items: [{ title: "FAQ", url: "/support/faq", items: [] }] },
      { title: "More", url: "/journal", items: [{ title: "Journal", url: "/journal", items: [] }] },
    ]);
    expect(request.mock.calls[0][3]).toEqual({ next: { tags: ["content:menus"], revalidate: 3600 } });
  });

  it("uses the built-in menus when the menus don't exist or are Shopify's starter menus", async () => {
    request.mockResolvedValue(menusResponse([
      { id: "1", handle: "main-menu", title: "Main menu", items: [item("Home", "/"), item("Catalog", "/collections/all"), item("Contact", "/pages/contact")] },
      { id: "2", handle: "footer", title: "Footer menu", items: [item("Search", "/search")] },
    ]));
    expect(await getSiteMenus()).toEqual(DEFAULT_MENUS);
    request.mockResolvedValue(menusResponse([]));
    expect(await getSiteMenus()).toEqual(DEFAULT_MENUS);
  });

  it("uses the built-in menus when Shopify fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    request.mockRejectedValue(new Error("HTTP Error: 500"));
    expect(await getSiteMenus()).toEqual(DEFAULT_MENUS);
  });
});

describe("writeSiteMenus", () => {
  it("updates existing menus and creates missing ones with HTTP links", async () => {
    request
      .mockResolvedValueOnce(menusResponse([{ id: "gid://shopify/Menu/1", handle: "main-menu", title: "Main menu", items: [] }]))
      .mockResolvedValueOnce({ menuUpdate: { userErrors: [] } })
      .mockResolvedValueOnce({ menuCreate: { userErrors: [] } });
    await writeSiteMenus({
      header: [{ title: "SHOP", url: "/shop", items: [{ title: "All", url: "/shop", items: [] }] }],
      footer: [{ title: "Help", url: "/support/faq", items: [{ title: "FAQ", url: "/support/faq", items: [] }] }],
    });
    const [, update] = request.mock.calls[1];
    expect(update).toMatchObject({ id: "gid://shopify/Menu/1", handle: "main-menu", items: [{ title: "SHOP", type: "HTTP", url: "/shop", items: [{ title: "All", type: "HTTP", url: "/shop" }] }] });
    const [query, create] = request.mock.calls[2];
    expect(query).toContain("menuCreate");
    expect(create).toMatchObject({ handle: "footer", title: "Footer menu" });
  });

  it("keeps menus in memory (never Shopify) in development without the Shopify keys", async () => {
    connected = false;
    const menus = { header: [{ title: "ONLY", url: "/shop", items: [] }], footer: DEFAULT_MENUS.footer };
    await writeSiteMenus(menus);
    expect(await getSiteMenus()).toEqual(menus);
    expect(request).not.toHaveBeenCalled();
  });

  it("shows a friendly message when the permission is missing", () => {
    expect(friendlyShopifyError(new Error("GraphQL Error: Access denied for menus field. Required access: `read_online_store_navigation`")))
      .toMatch(/write_online_store_navigation/);
  });
});

describe("SITE_MENUS_SCHEMA", () => {
  const good = {
    header: [{ title: "SHOP", url: "/shop", items: [{ title: "All", url: "/shop" }] }],
    footer: [{ title: "Help", items: [{ title: "FAQ", url: "/support/faq" }] }],
  };

  it("accepts a valid menu and gives footer columns their first link", () => {
    const parsed = SITE_MENUS_SCHEMA.parse(good);
    expect(parsed.footer[0].url).toBe("/support/faq");
    expect(parsed.header[0].items[0].items).toEqual([]);
  });

  it.each([
    ["an empty label", { ...good, header: [{ title: " ", url: "/shop", items: [] }] }],
    ["a label over 60 characters", { ...good, header: [{ title: "x".repeat(61), url: "/shop", items: [] }] }],
    ["an unsafe link", { ...good, header: [{ title: "Bad", url: "javascript:alert(1)", items: [] }] }],
    ["a protocol-relative link", { ...good, header: [{ title: "Bad", url: "//evil.example", items: [] }] }],
    ["more than 12 header links", { ...good, header: Array.from({ length: 13 }, () => ({ title: "A", url: "/", items: [] })) }],
    ["more than 12 dropdown links", { ...good, header: [{ title: "A", url: "/", items: Array.from({ length: 13 }, () => ({ title: "B", url: "/" })) }] }],
    ["an empty footer column", { ...good, footer: [{ title: "Help", items: [] }] }],
    ["no header links", { ...good, header: [] }],
  ])("refuses %s", (_, input) => {
    expect(SITE_MENUS_SCHEMA.safeParse(input).success).toBe(false);
  });
});

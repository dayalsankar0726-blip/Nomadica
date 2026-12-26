import { beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.fn();
let connected = true;
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T>(fn: T) => fn }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/shopify/admin", () => ({ getAdminClient: () => (connected ? { request } : null) }));

const {
  toSiteHref, mapShopifyPath, getSiteMenus, writeFooter, FOOTER_SCHEMA, friendlyShopifyError,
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
  it("reads the footer from Shopify; the header is always the fixed one", async () => {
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
    expect(menus.header).toEqual(DEFAULT_MENUS.header);
    expect(menus.header.map((i) => i.title)).toEqual(["HOME", "SHOP", "JOURNAL", "INSPIRATION", "ABOUT"]);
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

describe("writeFooter", () => {
  const footer = [{ title: "Help", url: "/support/faq", items: [{ title: "FAQ", url: "/support/faq", items: [] }] }];
  it("updates the footer menu, or creates it, and never touches the header menu", async () => {
    const main = { id: "gid://shopify/Menu/1", handle: "main-menu", title: "Main menu", items: [] };
    request
      .mockResolvedValueOnce(menusResponse([main, { id: "gid://shopify/Menu/2", handle: "footer", title: "Footer", items: [] }]))
      .mockResolvedValueOnce({ menuUpdate: { userErrors: [] } });
    await writeFooter(footer);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][1]).toMatchObject({ id: "gid://shopify/Menu/2", handle: "footer", items: [{ title: "Help", type: "HTTP", items: [{ title: "FAQ", type: "HTTP", url: "/support/faq" }] }] });

    request.mockReset();
    request.mockResolvedValueOnce(menusResponse([main])).mockResolvedValueOnce({ menuCreate: { userErrors: [] } });
    await writeFooter(footer);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][0]).toContain("menuCreate");
    expect(request.mock.calls[1][1]).toMatchObject({ handle: "footer", title: "Footer menu" });
  });

  it("keeps the footer in memory (never Shopify) in development without the Shopify keys", async () => {
    connected = false;
    await writeFooter(footer);
    expect(await getSiteMenus()).toEqual({ header: DEFAULT_MENUS.header, footer });
    expect(request).not.toHaveBeenCalled();
  });

  it("shows a friendly message when the permission is missing", () => {
    expect(friendlyShopifyError(new Error("GraphQL Error: Access denied for menus field. Required access: `read_online_store_navigation`")))
      .toMatch(/write_online_store_navigation/);
  });
});

describe("FOOTER_SCHEMA", () => {
  const faq = { title: "FAQ", url: "/support/faq" };
  const column = (items: unknown[], title = "Help") => ({ title, items });

  it("accepts valid columns and gives each its first link", () => {
    const [first] = FOOTER_SCHEMA.parse([column([faq])]);
    expect(first.url).toBe("/support/faq");
    expect(first.items[0].items).toEqual([]);
  });

  it.each([
    ["an empty label", [column([{ ...faq, title: " " }])]],
    ["a label over 60 characters", [column([faq], "x".repeat(61))]],
    ["an unsafe link", [column([{ title: "Bad", url: "javascript:alert(1)" }])]],
    ["a protocol-relative link", [column([{ title: "Bad", url: "//evil.example" }])]],
    ["more than 12 columns", Array.from({ length: 13 }, () => column([faq]))],
    ["more than 12 links in a column", [column(Array.from({ length: 13 }, () => faq))]],
    ["an empty column", [column([])]],
    ["no columns", []],
  ])("refuses %s", (_, input) => {
    expect(FOOTER_SCHEMA.safeParse(input).success).toBe(false);
  });
});

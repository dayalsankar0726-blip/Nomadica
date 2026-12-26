import { afterEach, describe, expect, it, vi } from "vitest";
import { bagLimits } from "@/lib/checkout/bagLimits";
import { buildServerCart } from "@/lib/checkout/serverCart";
import { settleStock, PRODUCT_INPUT } from "@/lib/content/products";
import { groupProducts } from "@/utils/productGroup";
import { ShopifyProductsAdmin } from "@/lib/shopify/products-admin";

vi.mock("server-only", () => ({}));

const row = (id: string, stock: number, stockWas?: number) => ({ id, options: [id], price: "799", compareAtPrice: "", sku: "", stock, stockWas });

describe("saving stock from the product screen", () => {
  it("keeps a sale made while the screen was open", () => {
    expect(settleStock([{ id: "a", stock: 3 }], [row("a", 5, 5)])).toMatchObject({ rows: [{ stock: 3 }], stale: false });
  });
  it("saves a number the admin changed", () => {
    expect(settleStock([{ id: "a", stock: 5 }], [row("a", 9, 5)])).toMatchObject({ rows: [{ stock: 9 }], stale: false });
  });
  it("doesn't save a change that started from an old number", () => {
    expect(settleStock([{ id: "a", stock: 3 }], [row("a", 9, 5)])).toMatchObject({ rows: [{ stock: 3 }], stale: true });
  });
  it("accepts an oversold product", () => {
    expect(PRODUCT_INPUT.shape.variants.safeParse([{ options: [], price: "799", compareAtPrice: "", sku: "", stock: -2, stockWas: -2 }]).success).toBe(true);
  });
});

const tee = { id: "p1", title: "Tee", detailsField: { value: JSON.stringify({ colours: [{ name: "Red", hex: "#ff0000", limited: 3 }, { name: "White", hex: "#ffffff" }] }) } };
const variant = (size: string, colour: string, available = true) => ({ title: `${size} / ${colour}`, available, selectedOptions: [{ name: "Size", value: size }, { name: "Colour", value: colour }] });

describe("what a bag can hold", () => {
  it("counts all sizes of a limited colour together", () => {
    const r = bagLimits([
      { id: "1", quantity: 2, product: tee, variant: variant("S", "Red") },
      { id: "2", quantity: 2, product: tee, variant: variant("M", "Red") },
      { id: "3", quantity: 9, product: tee, variant: variant("M", "White") },
    ]);
    expect(r.limits).toEqual({ 1: { left: 3, max: 1 }, 2: { left: 3, max: 1 } });
    expect(r.problems).toEqual(["Tee in Red: only 3 left. Please lower the quantity in your bag."]);
  });
  it("reports sold-out sizes and leaves a good bag alone", () => {
    expect(bagLimits([{ id: "1", quantity: 1, product: tee, variant: variant("S", "White", false) }]).problems).toEqual(["Tee (S / White) is sold out. Please remove it from your bag."]);
    expect(bagLimits([{ id: "1", quantity: 3, product: tee, variant: variant("S", "Red") }]).problems).toEqual([]);
  });
});

describe("stock check before paying", () => {
  afterEach(() => { vi.doUnmock("@/lib/shopify/admin"); vi.resetModules(); });
  const check = async (over: object, quantity: number) => {
    vi.resetModules();
    const node = { id: "v1", title: "S", sellableOnlineQuantity: 1, inventoryPolicy: "DENY", inventoryItem: { tracked: true }, product: { title: "Tee" }, ...over };
    vi.doMock("@/lib/shopify/admin", () => ({ getAdminClient: () => ({ request: async () => ({ nodes: [node] }) }) }));
    const { confirmStock } = await import("@/lib/checkout/orders");
    return confirmStock(buildServerCart("c", [{ variantId: "v1", title: "Tee", quantity, unitPrice: 100 }], "INR", false));
  };
  it("refuses more than the store has", async () => {
    await expect(check({}, 2)).rejects.toThrow(/Only 1 of Tee \(S\) left/);
    await expect(check({ sellableOnlineQuantity: 0 }, 1)).rejects.toThrow(/sold out/);
  });
  it("lets through what can be sold", async () => {
    await expect(check({}, 1)).resolves.toBeUndefined();
    await expect(check({ inventoryPolicy: "CONTINUE" }, 5)).resolves.toBeUndefined();
    await expect(check({ inventoryItem: { tracked: false } }, 5)).resolves.toBeUndefined();
  });
});

describe("shop cards", () => {
  const edge = (colour: string, price: string, was?: string) => ({ node: { id: colour, title: colour, price: { amount: price }, compareAtPrice: was ? { amount: was } : null, selectedOptions: [{ name: "Colour", value: colour }] } });
  it("uses the admin's name and shade for a product's only colour", () => {
    const p = { id: "1", name: "White Mountain Tee", handle: "a", price: 1, detailsField: { value: JSON.stringify({ colours: [{ name: "Teal", hex: "#008080" }] }) }, variants: { edges: [edge("Teal", "1")] } };
    expect(groupProducts([p])[0].colorVariants[0]).toMatchObject({ colorName: "Teal", colorHex: "#008080" });
  });
  it("shows each colour's own old price", () => {
    const p = { id: "1", name: "Tee", handle: "a", price: 700, originalPrice: 900, variants: { edges: [edge("Red", "700", "900"), edge("Black", "800")] } };
    expect(groupProducts([p])[0].colorVariants.map((c) => c.originalPrice)).toEqual([900, undefined]);
  });
});

describe("saving to a store with two locations", () => {
  type Call = { query: string; vars: Record<string, unknown> };
  // S / Red: 4 at the main location, 6 elsewhere, so Shopify's own total is 10.
  const store = (stockErrors: object[] = []) => {
    const calls: Call[] = [];
    const request = async (query: string, vars: Record<string, unknown> = {}) => {
      calls.push({ query, vars });
      if (query.includes("AdminLocations")) return { locations: { nodes: [{ id: "main", fulfillsOnlineOrders: true }, { id: "other" }] } };
      if (query.includes("AdminStock")) return { product: { variants: { nodes: [{ title: "S / Red", sku: "", inventoryPolicy: "DENY", inventoryItem: { id: "item1", tracked: true, inventoryLevel: { quantities: [{ quantity: 4 }] } } }] } } };
      if (query.includes("AdminProductDetail")) return { product: {
        id: "gid://shopify/Product/9", title: "Tee", tags: [], status: "ACTIVE",
        media: { nodes: [{ id: "gid://shopify/MediaImage/71", image: { url: "r.jpg" } }] },
        options: [{ name: "Size", optionValues: [{ name: "S" }] }, { name: "Colour", optionValues: [{ name: "Red" }] }],
        variants: { nodes: [{ id: "v1", price: "799", inventoryQuantity: 10, inventoryItem: { id: "item1" }, selectedOptions: [{ name: "Size", value: "S" }, { name: "Colour", value: "Red" }] }] },
        collections: { nodes: [] }, resourcePublicationsCount: { count: 1 },
        detailsField: { value: JSON.stringify({ colours: [{ name: "Red", hex: "#ff0000" }], photos: { 71: "Red" } }) },
      } };
      if (query.includes("productSet(")) return { productSet: { product: { id: "gid://shopify/Product/9", media: { nodes: [] } }, userErrors: [] } };
      if (query.includes("inventorySetQuantities(")) return { inventorySetQuantities: { userErrors: stockErrors } };
      if (query.includes("metafieldDefinitionCreate(")) return { metafieldDefinitionCreate: { userErrors: [] } };
      if (query.includes("metafieldsSet(")) return { metafieldsSet: { userErrors: [] } };
      if (query.includes("productVariantDetachMedia(")) return { productVariantDetachMedia: { userErrors: [] } };
      throw new Error(`Unexpected request: ${query}`);
    };
    return { calls, sent: (name: string) => calls.find((c) => c.query.includes(name))?.vars, admin: new ShopifyProductsAdmin({ request } as never) };
  };
  const load = async (s: ReturnType<typeof store>) => (await s.admin.get("gid://shopify/Product/9"))!;

  it("shows and saves the main location's number, starting from the number seen", async () => {
    const s = store();
    const before = await load(s);
    expect(before.variants[0].stock).toBe(4);
    await s.admin.save(before, { ...before, descriptionChanged: false, variants: [{ ...before.variants[0], stock: 7 }] });
    expect(s.sent("inventorySetQuantities(")).toMatchObject({ input: { quantities: [{ inventoryItemId: "item1", locationId: "main", quantity: 7, changeFromQuantity: 4 }] } });
  });
  it("doesn't touch stock or photos that weren't changed", async () => {
    const s = store();
    const before = await load(s);
    expect(await s.admin.save(before, { ...before, descriptionChanged: false })).toEqual({ id: before.id });
    expect(s.sent("inventorySetQuantities(")).toBeUndefined();
    expect(s.sent("productVariantDetachMedia(")).toBeUndefined();
  });
  it("still saves the colours when Shopify refuses the stock", async () => {
    const s = store([{ message: "stale" }]);
    const before = await load(s);
    const r = await s.admin.save(before, { ...before, descriptionChanged: false, variants: [{ ...before.variants[0], stock: 7 }] });
    expect(r).toMatchObject({ id: before.id, warning: expect.stringContaining("stale") });
    expect(s.sent("metafieldsSet(")).toBeDefined();
  });
  it("lets go of a colour's photo when the admin takes it away", async () => {
    const s = store();
    const before = await load(s);
    await s.admin.save(before, { ...before, descriptionChanged: false, images: before.images.map((img) => ({ ...img, colour: undefined })) });
    expect(s.sent("productVariantDetachMedia(")).toMatchObject({ variantMedia: [{ variantId: "v1", mediaIds: ["gid://shopify/MediaImage/71"] }] });
  });
});

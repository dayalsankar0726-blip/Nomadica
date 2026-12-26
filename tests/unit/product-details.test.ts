import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildVariantRows, changeOptionValues, PRODUCT_INPUT, setColourSize, usedOptions } from "@/lib/content/products";
import { SIZE_CHART_SCHEMA } from "@/lib/content/size-charts";
import { colourHex, limitedFor, ownColours, parseDetails, photosForColour } from "@/lib/products/details";
import { TEE_SIZE_CHART, sizeChartFor, sizesMissingFrom } from "@/lib/products/sizeChart";
import { ShopifyProductsAdmin } from "@/lib/shopify/products-admin";
import { groupProducts } from "@/utils/productGroup";

vi.mock("server-only", () => ({}));

const variant = (id: string, size: string, colour: string, available = true, image?: string) => ({
  node: { id, title: `${size} / ${colour}`, selectedOptions: [{ name: "Size", value: size }, { name: "Colour", value: colour }], price: { amount: "799" }, available, image: image ? { url: image } : null },
});
const tee = (details: object) => ({
  id: "gid://shopify/Product/1",
  title: "Trail Tee",
  name: "Trail Tee",
  handle: "trail-tee",
  price: 799,
  images: { edges: ["w.jpg", "b.jpg", "both.jpg"].map((url) => ({ node: { url } })) },
  media: { nodes: ["w.jpg", "b.jpg", "both.jpg"].map((url, i) => ({ id: `gid://shopify/MediaImage/${i + 1}`, image: { url } })) },
  detailsField: { value: JSON.stringify(details) },
  variants: { edges: [variant("v1", "S", "White", false, "w.jpg"), variant("v2", "S", "Black", true, "b.jpg"), variant("v3", "M", "White", false, "w.jpg")] },
});
const picked = { colours: [{ name: "White", hex: "#fafafa" }, { name: "Black", hex: "#1e1e1e", limited: 3 }], photos: { "1": "White", "2": "Black" }, limited: null };

describe("saved product details", () => {
  it("ignores missing or damaged data", () => {
    const empty = { colours: [], photos: {}, limited: null };
    for (const bad of [undefined, null, "", "{", "[]", { limited: 0, colours: "x", photos: 3 }, { limited: 2.5 }]) expect(parseDetails(bad)).toEqual(empty);
  });
  it("tells ‘no chart’ apart from ‘never chosen’", () => {
    expect(parseDetails({ sizeChart: "" }).sizeChart).toBe("");
    expect(parseDetails({}).sizeChart).toBeUndefined();
  });
  it("uses the picked shade, then the usual one for the name", () => {
    expect(colourHex("white", picked.colours)).toBe("#fafafa");
    expect(colourHex("Sand")).toBe("#D4C5B0");
    expect(colourHex("Mystery")).toMatch(/^#/);
  });
});

describe("colours inside one product", () => {
  it("keeps each colour's own sizes, stock and shade", () => {
    const [white, black] = ownColours(tee(picked));
    expect(white).toMatchObject({ name: "White", hex: "#fafafa", available: false, image: "w.jpg" });
    expect(white.variants.map((v) => v.node.id)).toEqual(["v1", "v3"]);
    expect(black.variants.map((v) => v.node.id)).toEqual(["v2"]);
    expect(black.available).toBe(true);
  });
  it("shows a colour's photos first, then the shared ones", () => {
    expect(photosForColour(tee(picked), "White")).toEqual(["w.jpg", "both.jpg"]);
    expect(photosForColour(tee(picked), "Black")).toEqual(["b.jpg", "both.jpg"]);
    expect(photosForColour(tee({}), "White")).toEqual(["w.jpg", "b.jpg", "both.jpg"]);
  });
  it("gives a card one swatch per colour, each with its own variants", () => {
    const [group] = groupProducts([tee(picked)], {});
    expect(group.colorVariants.map((c) => [c.colorName, c.soldOut, c.limited, c.image])).toEqual([["White", true, null, "w.jpg"], ["Black", false, 3, "b.jpg"]]);
    expect(group.colorVariants[0].id).toBe("gid://shopify/Product/1");
    expect(new Set(group.colorVariants.map((c) => c.productId))).toEqual(new Set(["gid://shopify/Product/1"]));
  });
  it("uses the product's own number only when it has no colours", () => {
    const d = parseDetails({ ...picked, limited: 9 });
    expect([limitedFor(d, "black"), limitedFor(d, "White"), limitedFor(d, null)]).toEqual([3, null, 9]);
  });
  it("gives a second design in the same colour its own card instead of hiding it", () => {
    const single = (id: string, name: string) => ({ id, name, title: name, handle: id, price: 1, productType: "T-Shirt", variants: { edges: [] } });
    const groups = groupProducts([single("1", "White Mountain Tee"), single("2", "White Beach Tee"), single("3", "Black City Tee")], { "T-Shirt": { displayName: "T-Shirts" } });
    expect(groups.map((g) => [g.name, g.colorVariants.map((c) => c.id)])).toEqual([["T-Shirts", ["1", "3"]], ["White Beach Tee", ["2"]]]);
  });
  it("never combines two designs of the same type into one card", () => {
    const other = { ...tee(picked), id: "gid://shopify/Product/2", name: "Peak Tee", title: "Peak Tee", handle: "peak-tee" };
    const types = { "T-Shirt": { displayName: "T-Shirts" } };
    const groups = groupProducts([tee(picked), other].map((p) => ({ ...p, productType: "T-Shirt" })), types);
    expect(groups.map((g) => g.name)).toEqual(["Trail Tee", "Peak Tee"]);
  });
});

describe("changing sizes and colours", () => {
  const size = { name: "Size", values: ["S", "M"] };
  const rows = buildVariantRows([size], [], { price: "799" }).map((r, i) => ({ ...r, id: `gid://shopify/ProductVariant/${i}`, stock: 5 + i }));
  it("keeps price, stock and ids when the first colour is added, and again when it is removed", () => {
    const colour = { name: "Colour", values: ["White"] };
    const added = changeOptionValues([size], rows, [size, colour]);
    expect(added.map((r) => [r.options, r.stock, r.id])).toEqual([[["S", "White"], 5, rows[0].id], [["M", "White"], 6, rows[1].id]]);
    const two = changeOptionValues([size, colour], added, [size, { ...colour, values: ["White", "Black"] }]);
    expect(two.map((r) => r.stock)).toEqual([5, 0, 6, 0]);
    expect(changeOptionValues([size, colour], added, [size])).toEqual(rows);
  });
});

describe("each colour has its own sizes", () => {
  const options = [{ name: "Size", values: ["S", "M", "L"] }, { name: "Colour", values: ["Red", "White"] }];
  const at = { size: 0, colour: 1 };
  const all = buildVariantRows(options, [], { price: "799" }).map((r, i) => ({ ...r, stock: i + 1 }));
  const noRedL = setColourSize(options, all, at, "L", "Red", false);
  const names = (rows: { options: string[] }[]) => rows.map((r) => r.options.join("/"));

  it("removes a size from one colour only, and puts it back in its place", () => {
    expect(names(noRedL)).toEqual(["S/Red", "S/White", "M/Red", "M/White", "L/White"]);
    const back = setColourSize(options, noRedL, at, "L", "Red", true);
    expect(names(back)).toEqual(names(all));
    expect(back.map((r) => r.stock)).toEqual([1, 2, 3, 4, 0, 6]);
  });
  it("keeps the gap when a size, a colour or another option is added", () => {
    const withSize = changeOptionValues(options, noRedL, [{ name: "Size", values: ["S", "M", "L", "XL"] }, options[1]]);
    expect(names(withSize)).toEqual([...names(noRedL), "XL/Red", "XL/White"]);
    const withColour = changeOptionValues(options, noRedL, [options[0], { name: "Colour", values: ["Red", "White", "Blue"] }]);
    expect(names(withColour)).toEqual(["S/Red", "S/White", "S/Blue", "M/Red", "M/White", "M/Blue", "L/White", "L/Blue"]);
    const withFabric = changeOptionValues(options, noRedL, [...options, { name: "Fabric", values: ["Cotton", "Linen"] }]);
    expect(withFabric).toHaveLength(10);
    expect(names(withFabric).some((n) => n.startsWith("L/Red"))).toBe(false);
  });
  it("drops a size nobody has any more", () => {
    const none = setColourSize(options, noRedL, at, "L", "White", false);
    expect(usedOptions(options, none)[0].values).toEqual(["S", "M"]);
  });
});

describe("size charts", () => {
  it("uses the chosen chart, ‘none’, or the automatic one", () => {
    const own = { ...TEE_SIZE_CHART, id: "own", title: "Own" };
    expect(sizeChartFor({ name: "Trail Tee" }, "own", [TEE_SIZE_CHART, own])).toBe(own);
    expect(sizeChartFor({ name: "Trail Tee" }, "")).toBeNull();
    expect(sizeChartFor({ name: "Trail Tee" }, "deleted")).toBeNull();
    expect(sizeChartFor({ name: "Trail Tee" })).toBe(TEE_SIZE_CHART);
  });
  it("lists sizes without measurements", () => {
    expect(sizesMissingFrom(TEE_SIZE_CHART, ["XS", "M - 40", "2XL"])).toEqual(["XS"]);
  });
  it("needs every box filled and no size twice", () => {
    expect(SIZE_CHART_SCHEMA.safeParse(TEE_SIZE_CHART).success).toBe(true);
    expect(SIZE_CHART_SCHEMA.safeParse({ ...TEE_SIZE_CHART, rows: [{ label: "Chest", values: ["38"] }] }).success).toBe(false);
    expect(SIZE_CHART_SCHEMA.safeParse({ ...TEE_SIZE_CHART, sizes: TEE_SIZE_CHART.sizes.map(() => "S") }).success).toBe(false);
  });
});

describe("saving to Shopify", () => {
  const input = {
    ...PRODUCT_INPUT.parse({
      title: "Trail Tee", description: "", descriptionChanged: false, status: "ACTIVE", vendor: "Nomadica", productType: "T-Shirt", tags: [],
      images: [{ url: "https://x.test/w.jpg", alt: "", colour: "White" }, { url: "https://x.test/all.jpg", alt: "" }],
      options: [{ name: "Colour", values: ["White"] }],
      variants: [{ options: ["White"], price: "799", compareAtPrice: "", sku: "", stock: 1 }],
      colours: [{ name: "White", hex: "#ffffff", limited: 3 }], sizeChart: "tee",
    }),
    published: false, collectionIds: [],
  };
  let calls: { query: string; vars: Record<string, never> }[];
  let detailErrors: { message: string }[];
  const client = {
    request: async (query: string, vars: Record<string, never>) => {
      calls.push({ query, vars });
      if (query.includes("productSet(")) return { productSet: { product: { id: "gid://shopify/Product/9", media: { nodes: [{ id: "gid://shopify/MediaImage/71" }, { id: "gid://shopify/MediaImage/72" }] } }, userErrors: [] } };
      if (query.includes("metafieldDefinitionCreate")) return { metafieldDefinitionCreate: { userErrors: [{ code: "TAKEN", message: "taken" }] } };
      if (query.includes("metafieldsSet")) return { metafieldsSet: { userErrors: detailErrors } };
      return { locations: { nodes: [{ id: "gid://shopify/Location/1" }] }, location: { id: "gid://shopify/Location/1" }, publications: { nodes: [] } };
    },
  };
  beforeEach(() => { calls = []; detailErrors = []; });
  const save = () => new ShopifyProductsAdmin(client as never).save(null, input as never);

  it("stores photo ids, the chart and the typed number, and gives the size its colour's photo", async () => {
    expect(await save()).toMatchObject({ id: "gid://shopify/Product/9" });
    const set = calls.find((c) => c.query.includes("metafieldsSet("))!.vars as unknown as { metafields: { value: string }[] };
    expect(JSON.parse(set.metafields[0].value)).toEqual({ colours: [{ name: "White", hex: "#ffffff", limited: 3 }], photos: { "71": "White" }, sizeChart: "tee", limited: null });
    expect(JSON.stringify(calls.find((c) => c.query.includes("productSet("))!.vars)).toContain('"file":{"originalSource":"https://x.test/w.jpg"');
  });
  it("warns instead of failing once the product exists, so it isn't added twice", async () => {
    detailErrors = [{ message: "nope" }];
    expect(await save()).toMatchObject({ id: "gid://shopify/Product/9", warning: expect.stringContaining("nope") });
  });
});

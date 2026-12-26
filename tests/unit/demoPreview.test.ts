import { afterEach, describe, expect, it, vi } from "vitest";

// devMocks reads NODE_ENV when it loads, so each case loads a fresh copy.
async function load(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value as string);
  return import("@/lib/devMocks");
}

const NO_KEYS = { SHOPIFY_APP_URL: "", NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN: "" };
const KEYS = { SHOPIFY_APP_URL: "shop.example.com", NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN: "token" };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("demo preview", () => {
  it("is on for a live deploy without Shopify keys: samples for the catalog only", async () => {
    const m = await load({ NODE_ENV: "production", ...NO_KEYS });
    expect(m.demoPreviewEnabled()).toBe(true);
    expect(m.catalogSamplesAllowed()).toBe(true);
    // Orders, accounts and checkout keep using the dev-only switch, which stays off.
    expect(m.devSamplesEnabled()).toBe(false);
  });

  it("switches itself off once the Shopify keys are added", async () => {
    const m = await load({ NODE_ENV: "production", ...KEYS });
    expect(m.demoPreviewEnabled()).toBe(false);
    expect(m.catalogSamplesAllowed()).toBe(false);
  });

  it("is never on in local development (sample mode covers that)", async () => {
    const m = await load({ NODE_ENV: "development", ...NO_KEYS });
    expect(m.demoPreviewEnabled()).toBe(false);
    expect(m.catalogSamplesAllowed()).toBe(true);
    expect(m.devSamplesEnabled()).toBe(true);
  });
});

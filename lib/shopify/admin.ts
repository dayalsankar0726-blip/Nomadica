// lib/shopify/admin.ts
import { ShopifyAdminClient, type AccessTokenSource } from '@/lib/shopify/client';

/**
 * Returns a Shopify Admin API client built only from server environment variables.
 *
 * The admin key must never be read from cookies, request data or files on disk:
 * it grants full store access, so it comes only from server settings. Two ways work:
 *
 * - SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET: an app made in Shopify's Dev Dashboard
 *   (every app made since January 2026). The website trades them for an Admin API key
 *   that lasts about 24 hours, and fetches a new one before it runs out.
 * - SHOPIFY_ADMIN_ACCESS_TOKEN: the permanent key of an older app made in Shopify admin
 *   (Settings → Apps → Develop apps) before 2026. Used first when it is set.
 */
export function getAdminClient(): ShopifyAdminClient | null {
  const shop = adminShopDomain();
  if (!shop) return null;
  const token = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  if (token) return new ShopifyAdminClient(shop, token);
  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return new ShopifyAdminClient(shop, clientCredentialsSource(shop, clientId, clientSecret));
}

/** The store's myshopify.com domain from the settings, without https:// or a trailing slash. */
export function adminShopDomain(): string | null {
  const raw = (process.env.SHOPIFY_ADMIN_SHOP || process.env.SHOPIFY_APP_URL || '').trim();
  const domain = raw.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  return domain || null;
}

// Fetch a new key this long before the old one runs out.
const REFRESH_EARLY_MS = 5 * 60 * 1000;

interface CachedKey {
  token: string;
  expiresAt: number;
}

interface KeyCache {
  keys: Map<string, CachedKey>;
  pending: Map<string, Promise<CachedKey>>;
}

// One cache per server process, kept on globalThis so dev reloads don't fetch a key per request.
const globalForKeys = globalThis as typeof globalThis & { __nomadicaShopifyKeys?: KeyCache };
function keyCache(): KeyCache {
  globalForKeys.__nomadicaShopifyKeys ??= { keys: new Map(), pending: new Map() };
  return globalForKeys.__nomadicaShopifyKeys;
}

/** For tests: forget every cached key. */
export function resetAdminKeyCache(): void {
  delete globalForKeys.__nomadicaShopifyKeys;
}

/**
 * Shopify's client credentials grant: POST the app's Client ID and secret to the store
 * and get back an Admin API key with an expiry. Only works when the app and the store
 * belong to the same Shopify organization.
 */
function clientCredentialsSource(shop: string, clientId: string, clientSecret: string): AccessTokenSource {
  const cacheKey = `${shop}|${clientId}`;
  return {
    async get() {
      const cache = keyCache();
      const cached = cache.keys.get(cacheKey);
      if (cached && cached.expiresAt - REFRESH_EARLY_MS > Date.now()) return cached.token;

      // Several requests at once share one key fetch.
      let pending = cache.pending.get(cacheKey);
      if (!pending) {
        pending = requestKey(shop, clientId, clientSecret).finally(() => cache.pending.delete(cacheKey));
        cache.pending.set(cacheKey, pending);
      }
      const fresh = await pending;
      cache.keys.set(cacheKey, fresh);
      return fresh.token;
    },
    invalidate() {
      keyCache().keys.delete(cacheKey);
    },
  };
}

async function requestKey(shop: string, clientId: string, clientSecret: string): Promise<CachedKey> {
  const response = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }),
    cache: 'no-store',
  });
  if (!response.ok) {
    // Never include the request or response body: it holds the secret or the key.
    throw new Error(
      `Shopify refused the dashboard app's Client ID and secret (HTTP ${response.status}). ` +
        'Check SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET and the store address, and that the app is installed on the store.'
    );
  }
  const data = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof data.access_token !== 'string' || !data.access_token) {
    throw new Error('Shopify answered without an Admin API key.');
  }
  // Shopify gives about 24 hours; assume 1 hour if it doesn't say.
  const seconds = typeof data.expires_in === 'number' && data.expires_in > 0 ? data.expires_in : 3600;
  return { token: data.access_token, expiresAt: Date.now() + seconds * 1000 };
}

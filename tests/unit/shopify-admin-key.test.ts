import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAdminClient, resetAdminKeyCache } from '@/lib/shopify/admin';

const SHOP = 'nomadica-test.myshopify.com';
const ENV_KEYS = ['SHOPIFY_ADMIN_ACCESS_TOKEN', 'SHOPIFY_CLIENT_ID', 'SHOPIFY_CLIENT_SECRET', 'SHOPIFY_ADMIN_SHOP', 'SHOPIFY_APP_URL'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('Shopify admin key', () => {
  const saved: Record<string, string | undefined> = {};
  let fetchMock: ReturnType<typeof vi.fn>;
  let keyNumber: number;
  let rejectKey: string | null;

  beforeEach(() => {
    for (const k of ENV_KEYS) { saved[k] = process.env[k]; delete process.env[k]; }
    resetAdminKeyCache();
    keyNumber = 0;
    rejectKey = null;
    fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith('/admin/oauth/access_token')) {
        keyNumber += 1;
        return json({ access_token: `key-${keyNumber}`, scope: 'read_products', expires_in: 86399 });
      }
      const key = (init.headers as Record<string, string>)['X-Shopify-Access-Token'];
      if (key === rejectKey) return new Response('Unauthorized', { status: 401 });
      return json({ data: { shop: { name: 'Nomadica', usedKey: key } } });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    for (const k of ENV_KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const tokenCalls = () => fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/admin/oauth/access_token'));

  it('is not connected without a store address and keys', () => {
    expect(getAdminClient()).toBeNull();
    process.env.SHOPIFY_APP_URL = SHOP;
    expect(getAdminClient()).toBeNull();
    process.env.SHOPIFY_CLIENT_ID = 'id';
    expect(getAdminClient()).toBeNull();
  });

  it('trades the Client ID and secret for a key and reuses it', async () => {
    process.env.SHOPIFY_APP_URL = `https://${SHOP}/`;
    process.env.SHOPIFY_CLIENT_ID = 'the-id';
    process.env.SHOPIFY_CLIENT_SECRET = 'the-secret';
    const client = getAdminClient()!;
    const first = await client.request('{ shop { name } }');
    const second = await getAdminClient()!.request('{ shop { name } }');
    expect(first.shop.usedKey).toBe('key-1');
    expect(second.shop.usedKey).toBe('key-1');
    expect(tokenCalls()).toHaveLength(1);

    const [url, init] = tokenCalls()[0];
    expect(url).toBe(`https://${SHOP}/admin/oauth/access_token`);
    const body = new URLSearchParams(String(init.body));
    expect(body.get('grant_type')).toBe('client_credentials');
    expect(body.get('client_id')).toBe('the-id');
    expect(body.get('client_secret')).toBe('the-secret');
    expect(fetchMock.mock.calls[1][0]).toBe(`https://${SHOP}/admin/api/2026-10/graphql.json`);
  });

  it('shares one key fetch between requests made at the same time', async () => {
    process.env.SHOPIFY_APP_URL = SHOP;
    process.env.SHOPIFY_CLIENT_ID = 'id';
    process.env.SHOPIFY_CLIENT_SECRET = 'secret';
    await Promise.all([1, 2, 3].map(() => getAdminClient()!.request('{ shop { name } }')));
    expect(tokenCalls()).toHaveLength(1);
  });

  it('fetches a new key shortly before the old one runs out', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    process.env.SHOPIFY_APP_URL = SHOP;
    process.env.SHOPIFY_CLIENT_ID = 'id';
    process.env.SHOPIFY_CLIENT_SECRET = 'secret';
    await getAdminClient()!.request('{ shop { name } }');
    vi.setSystemTime(Date.now() + 23 * 60 * 60 * 1000);
    expect((await getAdminClient()!.request('{ shop { name } }')).shop.usedKey).toBe('key-1');
    vi.setSystemTime(Date.now() + 56 * 60 * 1000);
    expect((await getAdminClient()!.request('{ shop { name } }')).shop.usedKey).toBe('key-2');
  });

  it('gets a fresh key and retries once when Shopify rejects the key', async () => {
    process.env.SHOPIFY_APP_URL = SHOP;
    process.env.SHOPIFY_CLIENT_ID = 'id';
    process.env.SHOPIFY_CLIENT_SECRET = 'secret';
    await getAdminClient()!.request('{ shop { name } }');
    rejectKey = 'key-1';
    const result = await getAdminClient()!.request('{ shop { name } }');
    expect(result.shop.usedKey).toBe('key-2');
  });

  it('keeps the secret out of the error when Shopify refuses the app', async () => {
    process.env.SHOPIFY_APP_URL = SHOP;
    process.env.SHOPIFY_CLIENT_ID = 'id';
    process.env.SHOPIFY_CLIENT_SECRET = 'very-secret-value';
    fetchMock.mockImplementationOnce(async () => json({ error: 'invalid_client' }, 400));
    const error = await getAdminClient()!.request('{ shop { name } }').catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toContain('HTTP 400');
    expect(error.message).not.toContain('very-secret-value');
  });

  it('uses an older app’s permanent key first when it is set', async () => {
    process.env.SHOPIFY_APP_URL = SHOP;
    process.env.SHOPIFY_ADMIN_ACCESS_TOKEN = 'shpat_permanent';
    process.env.SHOPIFY_CLIENT_ID = 'id';
    process.env.SHOPIFY_CLIENT_SECRET = 'secret';
    expect((await getAdminClient()!.request('{ shop { name } }')).shop.usedKey).toBe('shpat_permanent');
    expect(tokenCalls()).toHaveLength(0);
  });
});

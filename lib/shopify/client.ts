// lib/shopify/client.ts

/**
 * Shopify API version used for every Storefront and Admin request.
 * Shopify supports each version for about 12 months; update this (or the
 * SHOPIFY_API_VERSION setting) at least once a year. Supported versions:
 * https://shopify.dev/docs/api/usage/versioning
 */
export const SHOPIFY_API_VERSION =
  process.env.SHOPIFY_API_VERSION || process.env.NEXT_PUBLIC_SHOPIFY_API_VERSION || '2026-10';

interface GraphQLResponse<T = unknown> {
  data?: T;
  errors?: Array<{ message: string; extensions?: unknown }>;
}

interface ShopifyClientOptions {
  apiVersion?: string;
}

/**
 * A key that can change over time, such as Shopify's 24-hour Admin API keys.
 * `get` returns a valid key; `invalidate` drops it so the next `get` fetches a new one.
 */
export interface AccessTokenSource {
  get(): Promise<string>;
  invalidate(): void;
}

/**
 * Base Shopify GraphQL Client
 */
export class ShopifyClient {
  private shopUrl: string;
  private accessToken: string | AccessTokenSource;
  private apiVersion: string;

  constructor(
    shopUrl: string,
    accessToken: string | AccessTokenSource,
    options: ShopifyClientOptions = {}
  ) {
    this.shopUrl = shopUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
    this.accessToken = accessToken;
    this.apiVersion = options.apiVersion || SHOPIFY_API_VERSION;
  }

  protected getEndpoint(api: 'storefront' | 'admin' = 'storefront'): string {
    const pathPrefix = api === 'admin' ? 'admin/' : '';
    const baseUrl = `https://${this.shopUrl}/${pathPrefix}api/${this.apiVersion}`;
    return `${baseUrl}/graphql.json`;
  }

  // Untyped callers outside this file (auth, customers, checkout routes) rely on
  // the implicit `any` result; narrowing the default would break them.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async request<T = any>(
    query: string,
    variables?: Record<string, unknown>,
    api: 'storefront' | 'admin' = 'storefront',
    options?: { cache?: RequestCache; next?: { revalidate?: number | false; tags?: string[] } }
  ): Promise<T> {
    const endpoint = this.getEndpoint(api);
    const source = typeof this.accessToken === 'string' ? null : this.accessToken;
    const token = source ? await source.get() : (this.accessToken as string);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Use appropriate header based on API type
    if (api === 'storefront') {
      headers['X-Shopify-Storefront-Access-Token'] = token;
    } else {
      headers['X-Shopify-Access-Token'] = token;
    }

    const fetchOptions: RequestInit & {
      next?: { revalidate?: number | false; tags?: string[] };
    } = {
      method: 'POST',
      headers,
      body: JSON.stringify({
        query,
        variables: variables || {},
      }),
    };

    // Set custom cache or default next revalidate option for read-only storefront requests
    if (options?.cache) {
      fetchOptions.cache = options.cache;
    }
    if (options?.next) {
      fetchOptions.next = options.next;
    } else if (!options?.cache) {
      fetchOptions.cache = 'no-store'; // Always fetch fresh data per user request
    }

    try {
      let response = await fetch(endpoint, fetchOptions);

      // A changing key can expire or be revoked early: fetch a fresh one and try once more.
      if (response.status === 401 && source) {
        source.invalidate();
        const fresh = await source.get();
        headers[api === 'storefront' ? 'X-Shopify-Storefront-Access-Token' : 'X-Shopify-Access-Token'] = fresh;
        response = await fetch(endpoint, fetchOptions);
      }

      if (!response.ok) {
        throw new Error(
          `HTTP Error: ${response.status} ${response.statusText}`
        );
      }

      const data: GraphQLResponse<T> = await response.json();

      if (data.errors && data.errors.length > 0) {
        const errorMessage = data.errors.map((e) => e.message).join(', ');
        throw new Error(`GraphQL Error: ${errorMessage}`);
      }

      return data.data as T;
    } catch (error) {
      console.error('Shopify API request failed:', error);
      throw error;
    }
  }
}

/**
 * Shopify Storefront API Client (public, no auth needed)
 */
export class ShopifyStorefrontClient extends ShopifyClient {
  // Untyped callers outside this file (auth, customers, checkout routes) rely on
  // the implicit `any` result; narrowing the default would break them.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async request<T = any>(
    query: string,
    variables?: Record<string, unknown>,
    api?: 'storefront' | 'admin',
    options?: { cache?: RequestCache; next?: { revalidate?: number | false; tags?: string[] } }
  ): Promise<T> {
    return super.request<T>(query, variables, 'storefront', options);
  }
}

/**
 * Shopify Admin API Client (requires authentication)
 */
export class ShopifyAdminClient extends ShopifyClient {
  // Untyped callers outside this file (auth, customers, checkout routes) rely on
  // the implicit `any` result; narrowing the default would break them.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async request<T = any>(
    query: string,
    variables?: Record<string, unknown>,
    api?: 'storefront' | 'admin',
    options?: { cache?: RequestCache; next?: { revalidate?: number | false; tags?: string[] } }
  ): Promise<T> {
    return super.request<T>(query, variables, 'admin', options);
  }
}

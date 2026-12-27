// lib/content/supabase-server.ts
//
// Supabase clients for the server. Never import this from a client component: the service
// client holds the service-role key, which bypasses row-level security.
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from './supabase-public';

/** True when the Supabase settings are present, so the admin can work at all. */
export function adminConfigured(): boolean {
  return !!supabaseConfig() && !!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
}

/**
 * Client acting as the signed-in user (row-level security applies). Cookie writes are
 * ignored during Server Component rendering, where Next.js doesn't allow them; the proxy
 * refreshes the session on every /admin request, so that is safe.
 */
export async function createUserClient(): Promise<SupabaseClient> {
  const cfg = supabaseConfig();
  if (!cfg) throw new Error('Supabase is not configured');
  const store = await cookies();
  return createServerClient(cfg.url, cfg.anonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: the proxy keeps the session fresh instead.
        }
      },
    },
  });
}

/** Service-role client for admin-only server work (inviting users, bootstrapping owners). */
export function createServiceClient(): SupabaseClient {
  const cfg = supabaseConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!cfg || !key) throw new Error('Supabase is not configured');
  return createClient(cfg.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// lib/content/browser.ts
// Supabase client for admin pages in the browser (sign-in, password reset, image uploads).
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./supabase-public";

let client: SupabaseClient | null = null;

export function browserSupabase(): SupabaseClient | null {
  const cfg = supabaseConfig();
  if (!cfg) return null;
  client ??= createBrowserClient(cfg.url, cfg.anonKey);
  return client;
}

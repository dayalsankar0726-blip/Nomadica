// lib/content/supabase-public.ts
//
// The public half of the Supabase connection: the project's address and its publishable key.
// Both are made to be public (every visitor's browser may see them): row-level security only
// lets this key read active sections and videos. The SECRET key must never be written here;
// it stays in SUPABASE_SERVICE_ROLE_KEY on the server.
//
// Published builds fall back to the values below, so the website shows what is saved in the
// dashboard even where the two settings aren't filled in. Settings always win when both are
// set. `next dev` and tests get no fallback, so the local demo keeps working without keys.
//
// Safe to import anywhere. The names are written out in full because Next.js only fills in
// NEXT_PUBLIC_ settings in browser code when they are spelled literally.
const BUILT_IN = {
  url: 'https://dlmomhzjdlsmwexqrtiv.supabase.co',
  anonKey: 'sb_publishable_FfZtHyuzVYuqzKIOPRVxYg_eIaKFFzC',
};

export function supabaseConfig(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, '');
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  // Never mix one setting with one built-in value: they could belong to different projects.
  if (url && anonKey) return { url, anonKey };
  return process.env.NODE_ENV === 'production' ? BUILT_IN : null;
}

// lib/content/demo-login.ts
//
// The local demo login, pre-filled on the admin login page under `next dev`. It opens the
// in-memory demo (lib/content/demo.ts) only: it is not a Supabase account, and production
// builds neither show it nor accept it. Safe to import from client components.
export const DEMO_LOGIN = { email: 'demo@nomadica.local', password: 'nomadica-demo-2026' } as const;

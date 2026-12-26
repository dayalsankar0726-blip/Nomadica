// lib/content/demo.ts
//
// "Try the demo" for the content admin, on a developer's own computer only (`next dev`).
// It signs you in as a pretend owner and keeps every change in this server's memory, so you
// can click through the whole dashboard without a Supabase login. Nothing reaches Shopify,
// the database or the image storage, and it all resets when the server restarts.
//
// It is one shared demo shop: while Shopify / Supabase keys are missing, the website running
// on this same dev server reads the same memory (home sections and videos via
// lib/content/read.ts, products, collections and articles via lib/content/demo-catalog.ts),
// so a change saved in the demo dashboard shows on the local site on the next page load.
// In a production build (Vercel) demo mode is switched off completely.
import { cookies } from 'next/headers';
import { DEFAULT_HOME_SECTIONS, type SectionType } from './sections';
import type { Admin } from './auth';
import { DEMO_LOGIN } from './demo-login';

export const DEMO_COOKIE = 'nomadica_admin_demo';
/**
 * Set for the whole site (path /) while signed in to the demo, so the LOCAL website previews
 * the demo's home page and videos even when a real Supabase project is connected. Only read in
 * development; a production build never looks at it.
 */
export const DEMO_PREVIEW_COOKIE = 'nomadica_demo_preview';
export { DEMO_LOGIN } from './demo-login';

/** Demo mode only exists in development. */
export function demoAllowed(): boolean {
  return process.env.NODE_ENV !== 'production';
}

export async function isDemo(): Promise<boolean> {
  if (!demoAllowed()) return false;
  return (await cookies()).get(DEMO_COOKIE)?.value === '1';
}

export const DEMO_ADMIN: Admin = {
  userId: '00000000-0000-4000-8000-000000000001',
  email: DEMO_LOGIN.email,
  role: 'owner',
};

export type DemoSection = { id: string; type: SectionType; position: number; is_active: boolean; data: unknown; updated_at: string };
export type DemoVideo = { id: string; title: string; youtube_url: string; channel_name: string; is_active: boolean };
export type DemoPerson = { user_id: string; email: string; role: string; created_at: string };
type DemoStore = {
  sections: DemoSection[];
  videos: DemoVideo[];
  people: DemoPerson[];
  media: Map<string, { type: string; bytes: Uint8Array }>;
};

const now = () => new Date().toISOString();

const DEMO_VIDEOS: Array<[id: string, title: string, channel: string]> = [
  ['8G61a19Kk5U', '4K Landscapes of Iceland - Nature Relax Video with Nature Sounds', '4K Relaxation Channel'],
  ['6TYpt1RgnMQ', 'Norway 4K • Calm Nature Relaxation Film with Peaceful Meditation Music', 'Relaxation Film'],
  ['jLqmwvyRhsw', 'FLYING OVER PATAGONIA [4K] Nature Relaxation Film + Calming Music', 'Nature Relaxation Films'],
  ['DZLyixlrMW8', 'Switzerland from the Sky – Alps, Lakes & Iconic Landscapes | 4K Cinematic', 'Sherlock After Midnight'],
  ['b06ThXzoqRI', 'Hallstatt Austria 4K – A Lakeside Fairytale | Nature Relaxation Film', 'Relaxation Film'],
  ['ELVID9_URrQ', 'BULGARIA 4K UHD | Scenic Relaxation Film with Inspiring Cinematic Music', '4K Scenic Relaxation Film'],
];

/**
 * Fixed ids for the starting content, so an Edit link stays valid after a new sign-in or a
 * dev server restart (random ids made earlier-opened lists point at sections that were gone).
 */
const fixedId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function seed(): DemoStore {
  return {
    sections: DEFAULT_HOME_SECTIONS.map((s, i) => ({
      id: fixedId(100 + i),
      type: s.type,
      position: s.position,
      is_active: true,
      data: structuredClone(s.data),
      updated_at: now(),
    })),
    videos: [
      // A few of the website's built-in travel films (app/api/travel-shorts/route.ts).
      ...DEMO_VIDEOS.map(([videoId, title, channel], i) => ({
        id: fixedId(201 + i),
        title,
        youtube_url: `https://www.youtube.com/watch?v=${videoId}`,
        channel_name: channel,
        is_active: true,
      })),
    ],
    people: [{ user_id: DEMO_ADMIN.userId, email: DEMO_ADMIN.email, role: 'owner', created_at: now() }],
    media: new Map(),
  };
}

// Kept on globalThis so it survives hot reloads while you edit code.
const g = globalThis as unknown as { __nomadicaDemoV3?: DemoStore };

export function demoStore(): DemoStore {
  if (!g.__nomadicaDemoV3) g.__nomadicaDemoV3 = seed();
  return g.__nomadicaDemoV3;
}

/** The starting home page sections (fresh copies). */
export function seedDemoSections(): DemoSection[] {
  return seed().sections;
}

/** Back to the starting content. */
export function resetDemoStore(): void {
  g.__nomadicaDemoV3 = seed();
}

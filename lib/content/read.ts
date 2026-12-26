// lib/content/read.ts
//
// Public reads of admin-managed content. Uses Supabase's REST endpoint with the public
// (anon) key, so row-level security only lets it see active rows. Results are cached under a
// tag that the admin's server actions expire on every save, so changes show straight away.
// Any failure falls back to the built-in content: the site never goes blank.
//
// On a developer's computer without Supabase keys, the sections and videos come from the
// demo dashboard's memory (lib/content/demo.ts) instead, so what you change in the demo
// /admin shows on the local site on the next page load. Never in production.
import { DEFAULT_HOME_SECTIONS, toSection, type Section } from './sections';
import { youTubeId } from './links';
import { cookies } from 'next/headers';
import { DEMO_PREVIEW_COOKIE, demoAllowed, demoStore } from './demo';

export const HOME_TAG = 'content:home';
export const VIDEOS_TAG = 'content:videos';

export function supabaseConfig(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, '');
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return url && anonKey ? { url, anonKey } : null;
}

async function readRows<T>(path: string, tag: string): Promise<T[] | null> {
  const cfg = supabaseConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
      // Legacy anon keys are JWTs and also go in Authorization; newer sb_publishable_ keys don't.
      headers: cfg.anonKey.startsWith('eyJ')
        ? { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` }
        : { apikey: cfg.anonKey },
      next: { tags: [tag], revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Content request failed: ${res.status}`);
    return (await res.json()) as T[];
  } catch (err) {
    console.error('Failed to load site content:', err);
    return null;
  }
}

type SectionRow = { id: string; type: string; position: number; is_active: boolean; data: unknown };

/**
 * Local development only: read the demo dashboard's in-memory content when Supabase isn't set
 * up, or while signed in to the demo (its preview cookie), so demo edits show on the local site.
 * Production never gets past demoAllowed(), so it never reads cookies here.
 */
async function readsDemoContent(): Promise<boolean> {
  if (!demoAllowed()) return false;
  if (!supabaseConfig()) return true;
  return (await cookies()).get(DEMO_PREVIEW_COOKIE)?.value === '1';
}

/** The demo dashboard's active home sections, in position order. */
function demoSectionRows(): SectionRow[] {
  return demoStore()
    .sections.filter((s) => s.is_active)
    .sort((a, b) => a.position - b.position)
    .map((s) => ({ id: s.id, type: s.type, position: s.position, is_active: s.is_active, data: structuredClone(s.data) }));
}

/** The demo dashboard's active videos, in the order set there. */
function demoVideoRows(): VideoRow[] {
  return demoStore()
    .videos.filter((v) => v.is_active)
    .map((v) => ({ youtube_url: v.youtube_url, title: v.title, channel_name: v.channel_name }));
}

/** Active sections of a page in display order, or the built-in layout when none are available. */
export async function getPageSections(page = 'home'): Promise<Section[]> {
  // The demo dashboard only has a home page.
  const rows = (await readsDemoContent())
    ? (page === 'home' ? demoSectionRows() : [])
    : await readRows<SectionRow>(
        `sections?select=id,type,position,is_active,data&page=eq.${encodeURIComponent(page)}&is_active=eq.true&order=position.asc`,
        HOME_TAG,
      );
  const sections = (rows ?? []).map(toSection).filter((s): s is Section => s !== null);
  return sections.length > 0 ? sections : DEFAULT_HOME_SECTIONS;
}

export interface TravelVideo {
  videoId: string;
  title: string;
  channelTitle: string;
}

type VideoRow = { youtube_url: string; title: string | null; channel_name: string | null };

/** Active travel videos in order, or null when none are set up so callers keep their own list. */
export async function getTravelVideos(): Promise<TravelVideo[] | null> {
  const rows = (await readsDemoContent())
    ? demoVideoRows()
    : await readRows<VideoRow>(
        'travel_videos?select=youtube_url,title,channel_name&is_active=eq.true&order=position.asc',
        VIDEOS_TAG,
      );
  const videos = (rows ?? [])
    .map((r) => {
      const videoId = youTubeId(r.youtube_url ?? '');
      if (!videoId) return null;
      return { videoId, title: r.title?.trim() || 'Nomadica travel film', channelTitle: r.channel_name?.trim() || 'Nomadica' };
    })
    .filter((v): v is TravelVideo => v !== null);
  return videos.length > 0 ? videos : null;
}

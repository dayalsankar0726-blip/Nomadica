// lib/content/demo-actions.ts
//
// What the admin's server actions do in local demo mode: the same checks, but the changes go
// to the in-memory demo store (lib/content/demo.ts) instead of Supabase. The live website is
// never touched; the website running on this dev server shows the demo changes.
import { NEW_SECTION_DATA, SECTION_TYPES, checkSection, type SectionType } from './sections';
import { youTubeId } from './links';
import { DEMO_ADMIN, demoStore, seedDemoSections } from './demo';

type Result = { ok: true; message?: string; id?: string } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const DEMO_NOTE = ' (Demo: only the website on this computer shows it.)';

export function demoImportDefaultLayout(): Result {
  // Only the layout: videos and uploaded pictures (used by products too) stay.
  demoStore().sections = seedDemoSections();
  return { ok: true };
}

export function demoCreateSection(type: string): Result {
  if (!(SECTION_TYPES as string[]).includes(type)) return fail('Unknown section type');
  const store = demoStore();
  const last = Math.max(0, ...store.sections.map((s) => s.position));
  const id = crypto.randomUUID();
  store.sections.push({
    id,
    type: type as SectionType,
    position: last + 10,
    is_active: false,
    data: structuredClone(NEW_SECTION_DATA[type as SectionType]),
    updated_at: new Date().toISOString(),
  });
  return { ok: true, id };
}

export function demoSaveSection(id: string, data: unknown, isActive: boolean): Result {
  const row = demoStore().sections.find((s) => s.id === id);
  if (!row) return fail('This section no longer exists.');
  const parsed = checkSection(row.type, data, !!isActive);
  if (!parsed.ok) return fail(parsed.error);
  row.data = parsed.data;
  row.is_active = !!isActive;
  row.updated_at = new Date().toISOString();
  return { ok: true, message: (isActive ? 'Saved and shown.' : 'Saved as a draft. It is not on the website.') + DEMO_NOTE };
}

export function demoSetSectionActive(id: string, isActive: boolean): Result {
  const row = demoStore().sections.find((s) => s.id === id);
  if (!row) return fail('This section no longer exists.');
  if (isActive) {
    const parsed = checkSection(row.type, row.data, true);
    if (!parsed.ok) return fail(`Open the section and finish it first: ${parsed.error}`);
  }
  row.is_active = !!isActive;
  return { ok: true };
}

export function demoDeleteSection(id: string): Result {
  const store = demoStore();
  store.sections = store.sections.filter((s) => s.id !== id);
  return { ok: true };
}

export function demoReorderSections(ids: string[]): Result {
  const store = demoStore();
  ids.forEach((id, i) => {
    const row = store.sections.find((s) => s.id === id);
    if (row) row.position = (i + 1) * 10;
  });
  store.sections.sort((a, b) => a.position - b.position);
  return { ok: true };
}

export function demoSaveVideo(input: { id?: string; youtubeUrl: string; title: string; channelName: string; isActive: boolean }): Result {
  const url = String(input?.youtubeUrl ?? '').trim();
  if (!youTubeId(url)) return fail('Paste a YouTube link (a video, Short or youtu.be link).');
  const fields = {
    youtube_url: url.slice(0, 300),
    title: String(input.title ?? '').trim().slice(0, 160),
    channel_name: String(input.channelName ?? '').trim().slice(0, 80) || 'Nomadica',
    is_active: !!input.isActive,
  };
  const store = demoStore();
  if (input.id) {
    const row = store.videos.find((v) => v.id === input.id);
    if (!row) return fail('Unknown video');
    Object.assign(row, fields);
  } else {
    store.videos.push({ id: crypto.randomUUID(), ...fields });
  }
  return { ok: true };
}

export function demoDeleteVideo(id: string): Result {
  const store = demoStore();
  store.videos = store.videos.filter((v) => v.id !== id);
  return { ok: true };
}

export function demoReorderVideos(ids: string[]): Result {
  const store = demoStore();
  const byId = new Map(store.videos.map((v) => [v.id, v]));
  const ordered = ids.map((id) => byId.get(id)).filter((v) => !!v);
  store.videos = [...ordered, ...store.videos.filter((v) => !ids.includes(v.id))];
  return { ok: true };
}

export function demoAddAdmin(email: string, role: 'owner' | 'editor'): Result {
  const store = demoStore();
  const existing = store.people.find((p) => p.email === email);
  if (existing) existing.role = role;
  else store.people.push({ user_id: crypto.randomUUID(), email, role, created_at: new Date().toISOString() });
  return { ok: true, message: `${email} was added to the demo list. No real login was created.` };
}

export function demoRemoveAdmin(userId: string): Result {
  if (userId === DEMO_ADMIN.userId) return fail("You can't remove yourself.");
  const store = demoStore();
  store.people = store.people.filter((p) => p.user_id !== userId);
  return { ok: true };
}

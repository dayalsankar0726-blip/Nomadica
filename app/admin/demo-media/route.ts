// Image "uploads" in local demo mode: kept in the dev server's memory, never sent to Supabase.
import { NextResponse } from "next/server";
import { demoStore, isDemo } from "@/lib/content/demo";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  if (!(await isDemo())) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const type = request.headers.get("content-type") ?? "";
  if (!TYPES.includes(type)) return NextResponse.json({ error: "Use a JPG, PNG, WebP or GIF image." }, { status: 400 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) return NextResponse.json({ error: "That image is too large." }, { status: 400 });
  const id = crypto.randomUUID();
  demoStore().media.set(id, { type, bytes });
  return NextResponse.json({ url: `/admin/demo-media/${id}` });
}

// Email links (password reset) land here with a one-time code, which becomes a session.
import { NextResponse, type NextRequest } from "next/server";
import { createUserClient } from "@/lib/content/supabase-server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = request.nextUrl.searchParams.get("next");
  // Only ever continue to a page inside /admin.
  const target = next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
  if (code) {
    const supabase = await createUserClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(target, request.url));
  }
  return NextResponse.redirect(new URL("/admin/login?link=expired", request.url));
}

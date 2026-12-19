import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getClientIp, rateLimit } from "./lib/rate-limit/sharedLimiter";

/** /admin pages anyone may open: sign-in, password reset and the email link callback. */
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/reset", "/admin/auth/"];

/**
 * - /api: rate limit per client IP.
 * - /admin: keep the Supabase session fresh (pages can't write cookies themselves) and send
 *   signed-out visitors to the login page. Pages and actions still check admin rights
 *   themselves (lib/content/auth.ts); this is only the first gate.
 */
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/admin")) return adminGate(request);

  const ip = getClientIp(request.headers);
  const result = await rateLimit(ip);

  if (!result.allowed) {
    return NextResponse.json(
      {
        error: "Too Many Requests",
        message: "Rate limit exceeded. Please wait a moment and try again.",
      },
      {
        status: 429,
        headers: {
          "X-RateLimit-Limit": String(result.limit),
          "X-RateLimit-Remaining": String(result.remaining),
          "Retry-After": String(result.retryAfterSeconds),
        },
      }
    );
  }

  const response = NextResponse.next();
  response.headers.set("X-RateLimit-Limit", String(result.limit));
  response.headers.set("X-RateLimit-Remaining", String(result.remaining));
  return response;
}

async function adminGate(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_ADMIN_PATHS.some((p) => path === p || path.startsWith(p));

  let response = NextResponse.next({ request });
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  // Local "Try the demo" (lib/content/demo.ts): never in a production build.
  if (process.env.NODE_ENV !== "production" && request.cookies.get("nomadica_admin_demo")?.value === "1") return response;
  // Demo uploads, shown on the local website too (the route itself refuses in production).
  if (process.env.NODE_ENV !== "production" && request.nextUrl.pathname.startsWith("/admin/demo-media/")) return response;
  if (!url || !anonKey) return response; // Pages show a "not set up" message.

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getUser();

  if (!data.user && !isPublic) {
    const login = request.nextUrl.clone();
    login.pathname = "/admin/login";
    login.search = "";
    return NextResponse.redirect(login);
  }
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/api/:path*", "/admin/:path*", "/admin"],
};

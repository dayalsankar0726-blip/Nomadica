"use client";
import { usePathname } from "next/navigation";

/** The shop's header, footer and banners; hidden on the content admin (/admin). */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/admin" || pathname?.startsWith("/admin/")) return null;
  return <>{children}</>;
}

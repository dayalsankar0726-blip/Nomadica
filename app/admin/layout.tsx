import type { Metadata } from "next";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import { AdminTheme } from "./_components/AdminTheme";

export const metadata: Metadata = {
  title: "Nomadica admin",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppRouterCacheProvider options={{ key: "adm" }}>
      <AdminTheme>{children}</AdminTheme>
    </AppRouterCacheProvider>
  );
}

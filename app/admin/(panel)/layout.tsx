import { requireAdmin } from "@/lib/content/auth";
import { isDemo } from "@/lib/content/demo";
import { AdminShell } from "../_components/AdminShell";

const fmt = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

// Every page in the panel needs a signed-in admin; signed-out visitors go to /admin/login.
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const now = new Date();
  const from = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  const dateLabel = `Last 30 days · ${fmt(from)} – ${fmt(now)} ${now.getFullYear()}`;
  return (
    <AdminShell isOwner={admin.role === "owner"} email={admin.email} demo={await isDemo()} dateLabel={dateLabel}>
      {children}
    </AdminShell>
  );
}

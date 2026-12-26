import { requireAdmin } from "@/lib/content/auth";
import { AdminNotFound } from "../../_components/AdminNotFound";

// Any /admin address that doesn't exist: a "not found" message inside the admin (with its menu),
// instead of the shop's 404 page.
export default async function MissingAdminPage() {
  await requireAdmin();
  return <AdminNotFound />;
}

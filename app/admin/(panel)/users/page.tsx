import { Alert } from "@mui/material";
import { requireAdmin } from "@/lib/content/auth";
import { createServiceClient } from "@/lib/content/supabase-server";
import { demoStore, isDemo } from "@/lib/content/demo";
import { UserManager } from "../../_components/UserManager";
import { PageHeader } from "../../_components/PageHeader";

export default async function UsersPage() {
  const admin = await requireAdmin();
  if (admin.role !== "owner") {
    return <Alert severity="info">Only an owner can manage who has access.</Alert>;
  }
  const { data } = (await isDemo())
    ? { data: structuredClone(demoStore().people) }
    : await createServiceClient().from("admins").select("user_id, email, role, created_at").order("created_at");
  return (
    <>
      <PageHeader title="People" subtitle="Who can sign in to this dashboard. Editors change products, pages, logos and banners; owners can also change website details and policies, delete things and manage people." />
      <UserManager me={admin.userId} people={data ?? []} />
    </>
  );
}

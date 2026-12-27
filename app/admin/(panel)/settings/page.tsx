import { requireAdmin } from "@/lib/content/auth";
import { isDemo } from "@/lib/content/demo";
import { getAdminClient } from "@/lib/shopify/admin";
import { PageHeader } from "../../_components/PageHeader";
import { SettingsView } from "../../_components/SettingsView";

export default async function SettingsPage() {
  const admin = await requireAdmin();
  const demo = await isDemo();
  const shopify = demo ? "demo" : getAdminClient() ? "connected" : "missing";
  return (
    <>
      <PageHeader title="Settings" subtitle="Your account, the footer links, help and policy pages, the team and the Shopify connection." />
      <SettingsView email={admin.email} role={admin.role} demo={demo} shopify={shopify} />
    </>
  );
}

import { requireAdmin } from "@/lib/content/auth";
import { redirect } from "next/navigation";
import { createUserClient } from "@/lib/content/supabase-server";
import { demoStore, isDemo } from "@/lib/content/demo";
import { SECTION_TYPES, type SectionType } from "@/lib/content/sections";
import { SectionEditor } from "../../../_components/SectionEditor";
import { getSiteSettingsForAdmin } from "@/lib/settings/server";

export default async function EditSectionPage({ params }: { params: Promise<{ id: string }> }) {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  const { id } = await params;
  // An unknown or deleted section goes back to the list with a note, not the shop's 404 page.
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/home-page?missing=1");
  const row = (await isDemo())
    ? structuredClone(demoStore().sections.find((s) => s.id === id) ?? null)
    : (await (await createUserClient()).from("sections").select("id, type, is_active, data").eq("id", id).maybeSingle()).data;
  if (!row || !(SECTION_TYPES as string[]).includes(row.type)) redirect("/admin/home-page?missing=1");
  const { collectionOrder } = await getSiteSettingsForAdmin();
  return <SectionEditor key={row.id} id={row.id} type={row.type as SectionType} initialData={row.data} initialActive={row.is_active} collectionOrder={collectionOrder} />;
}

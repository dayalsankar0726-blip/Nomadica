import { requireAdmin } from "@/lib/content/auth";
import { HelpCenter } from "../../_components/HelpCenter";
import { PageHeader } from "../../_components/PageHeader";

export default async function HelpPage() {
  // Each page checks again: the shared layout alone is not a security boundary.
  await requireAdmin();
  return (
    <>
      <PageHeader title="Help Center" subtitle="Quick answers for running the store and the website." />
      <HelpCenter />
    </>
  );
}

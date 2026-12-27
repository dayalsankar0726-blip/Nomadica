import { Suspense } from "react";
import { adminConfigured } from "@/lib/content/supabase-server";
import { LoginForm } from "../../_components/LoginForm";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm ready={adminConfigured()} />
    </Suspense>
  );
}

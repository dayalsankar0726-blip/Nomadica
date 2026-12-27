"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import { browserSupabase } from "@/lib/content/browser";
import { AuthCard } from "./AuthCard";
import { demoSignIn } from "../actions";
import { DEMO_LOGIN } from "@/lib/content/demo-login";

// On a developer's computer (`next dev`) the form starts filled in with the local demo login,
// which opens the dashboard with sample content. Production builds leave the form empty.
const DEMO = process.env.NODE_ENV !== "production" ? DEMO_LOGIN : null;

/** `ready`: the server has the secret key, so signing in can work on this address. */
export function LoginForm({ ready }: { ready: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = browserSupabase();
  const [email, setEmail] = useState(DEMO?.email ?? "");
  const [password, setPassword] = useState(DEMO?.password ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "info" | "error" | "success"; text: string } | null>(
    params.get("denied") ? { kind: "error", text: "This account doesn't have access to the admin. Ask the owner to add you." }
      : params.get("link") ? { kind: "error", text: "That link has expired. Request a new one below." }
      : null
  );

  if ((!supabase || !ready) && !DEMO) {
    return (
      <AuthCard title="Nomadica admin">
        <Alert severity="warning">The dashboard isn&apos;t switched on at this address yet: its private Supabase key is missing.</Alert>
      </AuthCard>
    );
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    if (DEMO && email.trim().toLowerCase() === DEMO.email) {
      const r = await demoSignIn(email, password);
      setBusy(false);
      if (!r.ok) return setMessage({ kind: "error", text: r.error });
    } else {
      if (!supabase) {
        setBusy(false);
        return setMessage({ kind: "error", text: "The admin isn't set up yet: the Supabase settings are missing." });
      }
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (error) return setMessage({ kind: "error", text: "Email or password is wrong." });
    }
    router.replace("/admin");
    router.refresh();
  }

  async function forgot() {
    if (!supabase) return;
    if (!email.trim()) return setMessage({ kind: "info", text: "Type your email first, then click Forgot password." });
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/admin/auth/callback?next=/admin/reset`,
    });
    setBusy(false);
    setMessage({ kind: "success", text: "If that email has an account, a reset link is on its way." });
  }

  return (
    <AuthCard title="Nomadica admin" subtitle="Sign in to edit the website's sections, images and videos.">
      <Stack component="form" spacing={2} onSubmit={signIn}>
        <TextField label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {message && <Alert severity={message.kind} role="status">{message.text}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={busy}>{busy ? "Please wait…" : "Sign in"}</Button>
        <Button variant="text" onClick={forgot} disabled={busy} sx={{ alignSelf: "flex-start" }}>Forgot password</Button>
      </Stack>
      {DEMO && (
        <Typography sx={{ fontSize: 13, mt: 2 }} color="text.secondary">
          Demo login filled in: {DEMO.email} / {DEMO.password}. It shows sample content and never changes the real
          website. To use your own Supabase login, replace the email and password.
        </Typography>
      )}
    </AuthCard>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Stack, TextField } from "@mui/material";
import { browserSupabase } from "@/lib/content/browser";
import { AuthCard } from "../../_components/AuthCard";

/** Set a new password, after following a reset link or when an owner gave a temporary one. */
export default function ResetPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 10) return setMessage("Use at least 10 characters.");
    if (password !== confirm) return setMessage("The two passwords don't match.");
    const supabase = browserSupabase();
    if (!supabase) return setMessage("The admin isn't set up yet.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMessage("Couldn't change the password. Request a new reset link and try again.");
    router.replace("/admin");
    router.refresh();
  }

  return (
    <AuthCard title="Set a new password">
      <Stack component="form" spacing={2} onSubmit={save}>
        <TextField label="New password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} helperText="At least 10 characters." />
        <TextField label="Type it again" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {message && <Alert severity="error" role="status">{message}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={busy}>{busy ? "Saving…" : "Save password"}</Button>
      </Stack>
    </AuthCard>
  );
}

"use client";
// Shared "type the name to delete" dialog used by the list pages' delete buttons.
import { useState, useTransition } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from "@mui/material";

type Result = { ok: true } | { ok: false; error: string };

export function DeleteDialog({ name, what, detail, onClose, onDelete, onDeleted, confirmByTyping = true }: {
  name: string;
  /** "article", "product"… used in the labels. */
  what: string;
  detail: string;
  onClose: () => void;
  onDelete: (typedName: string) => Promise<Result>;
  onDeleted: () => void;
  /** Off for small things (a video, a section) where a plain "Delete?" is enough. */
  confirmByTyping?: boolean;
}) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ready = !confirmByTyping || typed.trim() === name.trim();

  function go() {
    setError(null);
    startTransition(async () => {
      const r = await onDelete(typed);
      if (!r.ok) return setError(r.error);
      onDeleted();
    });
  }

  return (
    <Dialog open onClose={pending ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Delete “{name}”?</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: confirmByTyping ? 2 : 0 }}>
          {detail}{confirmByTyping && ` Type the ${what}’s name to confirm.`}
        </DialogContentText>
        {confirmByTyping && (
          <TextField fullWidth label={`${what[0].toUpperCase()}${what.slice(1)} name`} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
        )}
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>Cancel</Button>
        <Button color="error" variant="contained" disabled={pending || !ready} onClick={go}>{pending ? "Deleting…" : "Delete"}</Button>
      </DialogActions>
    </Dialog>
  );
}

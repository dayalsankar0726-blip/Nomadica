"use client";
import { useState, useTransition } from "react";
import { useEditorGuard } from "./useEditorGuard";
import { useRouter } from "next/navigation";
import {
  Alert, Avatar, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, TextField as MuiTextField, Typography,
} from "@mui/material";
import { addAdmin, removeAdmin } from "../actions";
import { Row, SelectField, TextField } from "./fields";
import { ActionsHeader, ListCard, RowActions, TABLE_SX } from "./ListTable";

type Person = { user_id: string; email: string; role: string };

export function UserManager({ me, people }: { me: string; people: Person[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"editor" | "owner">("editor");
  const [confirming, setConfirming] = useState<Person | null>(null);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const guard = useEditorGuard({ email, password });

  function add(e: React.FormEvent) {
    e.preventDefault();
    startTransition(() => guard.once(async () => {
      const r = await addAdmin({ email, password, role });
      if (r.ok) {
        setMessage({ kind: "success", text: r.message ?? "Added." });
        setEmail("");
        setPassword("");
        guard.markSaved({ email: "", password: "" });
        router.refresh();
      } else setMessage({ kind: "error", text: r.error });
    }));
  }

  function remove(p: Person) {
    setConfirming(null);
    startTransition(async () => {
      const r = await removeAdmin(p.user_id);
      setMessage(r.ok ? { kind: "success", text: `${p.email} can no longer sign in to the admin.` } : { kind: "error", text: r.error });
      if (r.ok) router.refresh();
    });
  }

  return (
    <Stack spacing={3}>
      {message && <Alert severity={message.kind} role="status" onClose={() => setMessage(null)}>{message.text}</Alert>}
      <ListCard title="People with access" count={people.length}>
        <TableContainer sx={{ position: "relative" }}>
          <Table sx={TABLE_SX}>
            <TableHead>
              <TableRow>
                <TableCell>Person</TableCell>
                <TableCell>Role</TableCell>
                <TableCell align="right"><ActionsHeader /></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {people.map((p) => (
                <TableRow key={p.user_id} hover>
                  <TableCell sx={{ py: 1.5 }}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                      <Avatar sx={{ width: 36, height: 36, bgcolor: "#F4ECE2", color: "#6B4E37", fontSize: 14, fontWeight: 700, display: { xs: "none", sm: "flex" } }}>{p.email.slice(0, 2).toUpperCase()}</Avatar>
                      <Typography sx={{ fontWeight: 600, fontSize: 15, overflowWrap: "anywhere" }}>{p.email}{p.user_id === me && " (you)"}</Typography>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Chip label={p.role === "owner" ? "Owner" : "Editor"} size="small" sx={{ fontWeight: 600, bgcolor: p.role === "owner" ? "#241A13" : "#F4ECE2", color: p.role === "owner" ? "#fff" : "text.primary" }} />
                  </TableCell>
                  <TableCell align="right">
                    {p.user_id === me
                      ? <Typography sx={{ fontSize: 13, color: "text.secondary" }}>—</Typography>
                      : <RowActions name={p.email} onDelete={() => setConfirming(p)} busy={pending} />}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </ListCard>

      <Paper component="form" onSubmit={add} sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h2" component="h2">Add a person</Typography>
          <Row>
            <TextField label="Email" required value={email} onChange={setEmail} />
            <SelectField label="Role" value={role} onChange={setRole} options={[{ value: "editor", label: "Editor" }, { value: "owner", label: "Owner" }]} />
          </Row>
          <MuiTextField
            label="Temporary password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            slotProps={{ htmlInput: { minLength: 10 } }}
            error={password.length > 0 && password.length < 10}
            helperText="At least 10 characters. Send it to them privately; they can change it under “Change password”."
          />
          <Stack direction="row"><Button type="submit" variant="contained" disabled={pending}>Add person</Button></Stack>
        </Stack>
      </Paper>

      <Dialog open={!!confirming} onClose={() => setConfirming(null)}>
        <DialogTitle>Remove access?</DialogTitle>
        <DialogContent>
          <DialogContentText>{confirming?.email} will no longer be able to sign in to the admin.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => confirming && remove(confirming)}>Remove</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

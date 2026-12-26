"use client";
import { useState, useTransition } from "react";
import { useEditorGuard } from "./useEditorGuard";
import { useRouter } from "next/navigation";
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, Paper,
  Snackbar, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography,
} from "@mui/material";
import { ArrowDown, ArrowUp, Clapperboard } from "lucide-react";
import { youTubeId } from "@/lib/content/links";
import { deleteVideo, reorderVideos, saveVideo, type ActionResult } from "../actions";
import { Row, ShowSwitch, TextField } from "./fields";
import { ActionsHeader, ListCard, RowActions, ShownHeader, TABLE_SX, Thumb, from } from "./ListTable";

export type VideoRow = { id: string; title: string; youtube_url: string; channel_name: string; is_active: boolean };

const EMPTY = { youtubeUrl: "", title: "", channelName: "Nomadica" };
type Notice = { kind: "success" | "error"; text: string };

export function VideoManager({ initial }: { initial: VideoRow[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [draft, setDraft] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<VideoRow | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();
  // Warns before leaving with a half-filled form; the "saved" version is the empty form, or the video being edited.
  const guard = useEditorGuard(draft);

  // Keep the list in step with the server after each refresh.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setItems(initial);
  }

  const run = (fn: () => Promise<ActionResult>, ok: string, after?: () => void, undo?: () => void) =>
    startTransition(() => guard.once(async () => {
      const r = await fn();
      if (r.ok) {
        setNotice({ kind: "success", text: ok });
        after?.();
        router.refresh();
      } else {
        undo?.();
        setNotice({ kind: "error", text: r.error });
      }
    }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!youTubeId(draft.youtubeUrl)) return setNotice({ kind: "error", text: "Paste a YouTube link (a video, Short or youtu.be link)." });
    const current = editing ? items.find((i) => i.id === editing) : null;
    run(
      () => saveVideo({ id: editing ?? undefined, ...draft, isActive: current ? current.is_active : true }),
      editing ? "Video updated." : "Video added. It is live on the website.",
      () => { setDraft(EMPTY); setEditing(null); guard.markSaved(EMPTY); },
    );
  }

  function move(i: number, by: number) {
    const before = items;
    const next = [...items];
    const [it] = next.splice(i, 1);
    next.splice(i + by, 0, it);
    setItems(next);
    run(() => reorderVideos(next.map((v) => v.id)), "New order saved.", undefined, () => setItems(before));
  }

  function remove(v: VideoRow) {
    setConfirming(null);
    const before = items;
    setItems(items.filter((x) => x.id !== v.id));
    run(() => deleteVideo(v.id), "Video deleted.", undefined, () => setItems(before));
  }

  return (
    <Stack spacing={3}>
      <Paper component="form" onSubmit={submit} sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h2" component="h2">{editing ? "Edit video" : "Add a video"}</Typography>
          <TextField label="YouTube link" required value={draft.youtubeUrl} onChange={(youtubeUrl) => setDraft({ ...draft, youtubeUrl })} placeholder="https://youtube.com/shorts/…" help="A video, Short or youtu.be link." />
          <Row>
            <TextField label="Title" value={draft.title} onChange={(title) => setDraft({ ...draft, title })} />
            <TextField label="Channel name" value={draft.channelName} onChange={(channelName) => setDraft({ ...draft, channelName })} />
          </Row>
          <Stack direction="row" spacing={1}>
            <Button type="submit" variant="contained" disabled={pending}>{editing ? "Save video" : "Add video"}</Button>
            {editing && <Button variant="outlined" onClick={() => { setEditing(null); setDraft(EMPTY); guard.markSaved(EMPTY); }}>Cancel</Button>}
          </Stack>
        </Stack>
      </Paper>

      <ListCard title="All videos" count={items.length}>
        {items.length === 0 ? (
          <Alert severity="info">No videos yet. Add one above. While this list is empty the page shows its built-in selection.</Alert>
        ) : (
          <>
          {items.every((v) => !v.is_active) && (
            <Alert severity="warning" sx={{ mb: 1.5 }}>Every video is hidden, so the website shows its built-in selection instead. Show at least one to use your own list.</Alert>
          )}
          <TableContainer sx={{ position: "relative" }}>
            <Table sx={{ ...TABLE_SX, "& th, & td": { px: { xs: 0.5, sm: 2 } } }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: { sm: 96 } }}><Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>Order</Box><Box component="span" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", display: { sm: "none" } }}>Order</Box></TableCell>
                  <TableCell>Video</TableCell>
                  <TableCell sx={from("md")}>Channel</TableCell>
                  <TableCell sx={from("xl")}>YouTube link</TableCell>
                  <TableCell><ShownHeader /></TableCell>
                  <TableCell align="right"><ActionsHeader /></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((v, i) => {
                  const vid = youTubeId(v.youtube_url);
                  const name = v.title || "this video";
                  return (
                    <TableRow key={v.id} hover selected={editing === v.id} sx={{ "& td": { opacity: v.is_active ? 1 : 0.7 } }}>
                      <TableCell sx={{ whiteSpace: "nowrap", "& > div": { display: "flex", flexDirection: { xs: "column", sm: "row" } } }}>
                        <div>
                        <Tooltip title="Move up"><span><IconButton size="small" aria-label={`Move ${name} up`} disabled={pending || i === 0} onClick={() => move(i, -1)}><ArrowUp size={17} /></IconButton></span></Tooltip>
                        <Tooltip title="Move down"><span><IconButton size="small" aria-label={`Move ${name} down`} disabled={pending || i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={17} /></IconButton></span></Tooltip>
                        </div>
                      </TableCell>
                      <TableCell sx={{ py: 1.25 }}>
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                          <Thumb src={vid ? `https://img.youtube.com/vi/${vid}/default.jpg` : null} icon={Clapperboard} wide />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 600, fontSize: 15, overflowWrap: "anywhere" }}>{v.title || "Untitled"}</Typography>
                            <Typography sx={{ fontSize: 12, color: "text.secondary", display: { md: "none" } }}>{v.channel_name}</Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ ...from("md"), color: "text.secondary" }}>{v.channel_name || "—"}</TableCell>
                      <TableCell sx={{ ...from("xl"), color: "text.secondary", maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.youtube_url}</TableCell>
                      <TableCell>
                        <ShowSwitch
                          checked={v.is_active}
                          disabled={pending}
                          name={name}
                          onChange={() => {
                            const before = items;
                            setItems(items.map((x) => (x.id === v.id ? { ...x, is_active: !x.is_active } : x)));
                            run(() => saveVideo({ id: v.id, youtubeUrl: v.youtube_url, title: v.title, channelName: v.channel_name, isActive: !v.is_active }), v.is_active ? "Video hidden." : "Video shown.", undefined, () => setItems(before));
                          }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <RowActions
                          name={name}
                          viewHref={vid ? `https://www.youtube.com/watch?v=${vid}` : undefined}
                          onEdit={() => { const next = { youtubeUrl: v.youtube_url, title: v.title, channelName: v.channel_name }; setEditing(v.id); setDraft(next); guard.markSaved(next); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                          onDelete={() => setConfirming(v)}
                          busy={pending}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          </>
        )}
      </ListCard>

      <Dialog open={!!confirming} onClose={() => setConfirming(null)}>
        <DialogTitle>Delete this video?</DialogTitle>
        <DialogContent>
          <DialogContentText>&ldquo;{confirming?.title || "This video"}&rdquo; will be removed from the travel shorts page. To keep it for later, switch it to Hidden instead.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => confirming && remove(confirming)}>Delete</Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={!!notice} autoHideDuration={notice?.kind === "error" ? null : 4000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {notice ? <Alert severity={notice.kind} variant="filled" onClose={() => setNotice(null)}>{notice.text}</Alert> : undefined}
      </Snackbar>
    </Stack>
  );
}

"use client";
// Shared pieces for the admin's list tables, so every list (products, collections, articles,
// sections, videos, people) looks and behaves the same: a card with a title row, a table,
// a small thumbnail and the View / Edit / Delete icon buttons.
import Link from "next/link";
import { Box, IconButton, Paper, Stack, Tooltip, Typography } from "@mui/material";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";

export const BROWN = "#6B4E37";
export const DARK = "#241A13";

/** The table look used everywhere. */
export const TABLE_SX = {
  "& th": { color: "text.primary", fontWeight: 600, fontSize: 14, borderColor: "#EFE7DD", whiteSpace: "nowrap" },
  "& td": { borderColor: "#F4EEE6", fontSize: 14 },
  "& th, & td": { px: { xs: 1, sm: 2 } },
  "& tbody tr:last-of-type td": { borderBottom: 0 },
} as const;

/** Hide a column below a breakpoint. */
export const from = (bp: "sm" | "md" | "lg" | "xl") => ({ display: { xs: "none", [bp]: "table-cell" } });

/** Text only screen readers hear (kept inside the cell so it can't widen the page). */
export function SrOnly({ children }: { children: React.ReactNode }) {
  return (
    <Box component="span" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>
      {children}
    </Box>
  );
}

/** "Actions" header: the word on wider screens, screen-reader only on phones. */
export function ActionsHeader() {
  return (
    <>
      <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>Actions</Box>
      <Box component="span" sx={{ display: { sm: "none" } }}><SrOnly>Actions</SrOnly></Box>
    </>
  );
}

/** "On website" header, shortened on phones. */
export function ShownHeader() {
  return (
    <>
      <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>On website</Box>
      <Box component="span" sx={{ display: { sm: "none" } }}>Show</Box>
    </>
  );
}

/** The card around a list: a dot, the title and count, and tools (search, New button) on the right. */
export function ListCard({ title, count, tools, children }: { title: string; count?: number; tools?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ alignItems: { md: "center" }, mb: 2 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flex: 1 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: "#C9A27E", boxShadow: "0 0 0 4px #F4ECE2" }} />
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18 }}>{title}</Typography>
          {count !== undefined && <Typography sx={{ color: "text.secondary", fontSize: 14 }}>({count})</Typography>}
        </Stack>
        {tools && (
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{
              alignItems: { sm: "center" },
              // Search box and buttons share one height, and buttons never shrink (which clipped their text).
              // 44px matches the theme's minimum button height (an easy tap target).
              "& .MuiInputBase-root, & .MuiButton-root": { height: 44, boxSizing: "border-box" },
              "& .MuiButton-root": { flexShrink: 0, whiteSpace: "nowrap", px: 2 },
            }}
          >
            {tools}
          </Stack>
        )}
      </Stack>
      {children}
    </Paper>
  );
}

/** A small rounded picture for the first column (hidden on phones to save room). */
export function Thumb({ src, icon: Icon, wide }: { src?: string | null; icon: React.ComponentType<{ size?: number }>; wide?: boolean }) {
  return (
    <Box
      sx={{
        width: wide ? 64 : 52, height: wide ? 48 : 52, flexShrink: 0, display: { xs: "none", sm: "grid" }, placeItems: "center",
        borderRadius: "10px", overflow: "hidden", bgcolor: "#F4ECE2", border: "1px solid #EFE7DD", color: BROWN,
      }}
    >
      {src
        ? // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : <Icon size={20} />}
    </Box>
  );
}

/** View (opens the website), Edit and Delete icon buttons. Leave one out by not passing it. */
export function RowActions({ name, viewHref, viewDisabled, editHref, onEdit, editDisabledReason, onDelete, busy }: {
  name: string;
  viewHref?: string;
  viewDisabled?: boolean;
  editHref?: string;
  onEdit?: () => void;
  /** Shows a greyed-out Edit with this explanation (for things that can't be edited). */
  editDisabledReason?: string;
  onDelete?: () => void;
  busy?: boolean;
}) {
  return (
    <Stack direction="row" sx={{ justifyContent: "flex-end", alignItems: "center", whiteSpace: "nowrap" }}>
      {viewHref && (
        <Tooltip title={viewDisabled ? "Not on the website yet" : "View on website"}>
          <span>
            <IconButton size="small" component="a" href={viewHref} target="_blank" rel="noreferrer" disabled={viewDisabled} aria-label={`View ${name} on the website`} sx={{ display: { xs: "none", sm: "inline-flex" } }}>
              <ExternalLink size={17} />
            </IconButton>
          </span>
        </Tooltip>
      )}
      {editHref ? (
        <Tooltip title="Edit">
          <IconButton size="small" component={Link} href={editHref} aria-label={`Edit ${name}`}><Pencil size={17} /></IconButton>
        </Tooltip>
      ) : onEdit ? (
        <Tooltip title="Edit">
          <span><IconButton size="small" onClick={onEdit} disabled={busy} aria-label={`Edit ${name}`}><Pencil size={17} /></IconButton></span>
        </Tooltip>
      ) : editDisabledReason ? (
        <Tooltip title={editDisabledReason}>
          <span><IconButton size="small" disabled aria-label={`${name} can't be edited: ${editDisabledReason}`}><Pencil size={17} /></IconButton></span>
        </Tooltip>
      ) : null}
      {onDelete && (
        <Tooltip title="Delete">
          <span><IconButton size="small" color="error" onClick={onDelete} disabled={busy} aria-label={`Delete ${name}`}><Trash2 size={17} /></IconButton></span>
        </Tooltip>
      )}
    </Stack>
  );
}

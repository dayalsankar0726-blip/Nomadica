"use client";
import Link from "next/link";
import { Button, Paper, Stack, Typography } from "@mui/material";
import { SearchX } from "lucide-react";

export function AdminNotFound() {
  return (
    <Paper sx={{ p: { xs: 3, sm: 5 }, textAlign: "center" }}>
      <Stack spacing={1.5} sx={{ alignItems: "center" }}>
        <SearchX size={36} aria-hidden="true" color="#8A6A4F" />
        <Typography component="h1" sx={{ fontWeight: 700, fontSize: 22, fontFamily: "'Playfair Display', serif" }}>This page doesn’t exist</Typography>
        <Typography sx={{ color: "text.secondary", maxWidth: 420 }}>
          The link may be old or mistyped. Use the menu on the left, or go back to the dashboard.
        </Typography>
        <Button component={Link} href="/admin" variant="contained" sx={{ bgcolor: "#241A13", "&:hover": { bgcolor: "#3A2B20" } }}>
          Go to the dashboard
        </Button>
      </Stack>
    </Paper>
  );
}

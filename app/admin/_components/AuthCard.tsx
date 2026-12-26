"use client";
import { Box, Paper, Stack, Typography } from "@mui/material";

/** Centred card used by the sign-in and password pages. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2, bgcolor: "background.default" }}>
      <Paper sx={{ width: "100%", maxWidth: 420, p: { xs: 3, sm: 4 } }}>
        <Stack spacing={2}>
          <Box>
            <Typography variant="h1" component="h1">{title}</Typography>
            {subtitle && <Typography color="text.secondary" sx={{ mt: 0.5 }}>{subtitle}</Typography>}
          </Box>
          {children}
        </Stack>
      </Paper>
    </Box>
  );
}

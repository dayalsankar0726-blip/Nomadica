import { Box, Typography } from "@mui/material";

export function PageHeader({ title, subtitle, back }: { title: string; subtitle?: string; back?: React.ReactNode }) {
  return (
    <Box sx={{ mb: 3 }}>
      {back}
      <Typography variant="h1" component="h1">{title}</Typography>
      {subtitle && <Typography color="text.secondary" sx={{ mt: 0.5 }}>{subtitle}</Typography>}
    </Box>
  );
}

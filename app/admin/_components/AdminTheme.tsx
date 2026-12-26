"use client";
// Material UI theme for the admin only; the storefront keeps Tailwind.
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";

const theme = createTheme({
  palette: {
    primary: { main: "#6B4E37", dark: "#553D2B", contrastText: "#FFFFFF" },
    secondary: { main: "#C9A27E" },
    background: { default: "#F6F2EC", paper: "#FFFFFF" },
    text: { primary: "#1E1E1E", secondary: "#5B5048" },
    error: { main: "#B42318" },
    success: { main: "#1F7A4D" },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: "var(--font-montserrat), Montserrat, system-ui, sans-serif",
    h1: { fontSize: "1.75rem", fontWeight: 700, lineHeight: 1.2 },
    h2: { fontSize: "1.125rem", fontWeight: 700 },
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { minHeight: 44 } } },
    MuiIconButton: { styleOverrides: { root: { width: 44, height: 44 } } },
    MuiTextField: { defaultProps: { fullWidth: true } },
    MuiPaper: {
      defaultProps: { variant: "outlined" },
      styleOverrides: { outlined: { borderColor: "#EAE2D7" }, rounded: { borderRadius: 16 } },
    },
    // 16px inputs stop phones from zooming in when a field is focused.
    MuiInputBase: { styleOverrides: { input: { fontSize: 16 } } },
  },
});

export function AdminTheme({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}

"use client";
// The Pages & policies list: each information page and store policy, whether the website shows
// the text saved in Shopify or its built-in text, and an Edit button.
import { Box, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";
import { FileText, Scale } from "lucide-react";
import { ActionsHeader, BROWN, ListCard, RowActions, TABLE_SX, Thumb, from } from "../../_components/ListTable";

export type PageRowStatus = "saved" | "hidden" | "builtin";

export interface PageRow {
  key: string;
  label: string;
  description: string;
  path: string;
  kind: "page" | "policy";
  status: PageRowStatus;
}

const STATUS: Record<PageRowStatus, { label: string; help: string; bg: string; color: string }> = {
  saved: { label: "Saved in Shopify", help: "The website shows the text saved in Shopify.", bg: "#E6F4EC", color: "#1F7A4D" },
  hidden: { label: "Hidden in Shopify", help: "Saved in Shopify but switched off, so the website shows the built-in text.", bg: "#FFF4E5", color: "#8A5300" },
  builtin: { label: "Built-in text", help: "Nothing saved in Shopify yet, so the website shows the built-in text.", bg: "#F4ECE2", color: BROWN },
};

export function PagesList({ rows }: { rows: PageRow[] }) {
  return (
    <ListCard title="Help & policy pages" count={rows.length}>
      <TableContainer>
        <Table sx={TABLE_SX}>
          <TableHead>
            <TableRow>
              <TableCell>Page</TableCell>
              <TableCell sx={from("md")}>On the website</TableCell>
              <TableCell>Text shown</TableCell>
              <TableCell align="right"><ActionsHeader /></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const status = STATUS[row.status];
              return (
                <TableRow key={row.key} hover>
                  <TableCell sx={{ py: 1.5 }}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                      <Thumb icon={row.kind === "policy" ? Scale : FileText} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{row.label}</Typography>
                        <Typography sx={{ color: "text.secondary", fontSize: 13, display: { xs: "none", sm: "block" } }}>{row.description}</Typography>
                      </Box>
                    </Stack>
                  </TableCell>
                  <TableCell sx={{ ...from("md"), color: "text.secondary" }}>{row.path}</TableCell>
                  <TableCell>
                    <Chip label={status.label} title={status.help} size="small" sx={{ fontWeight: 600, bgcolor: status.bg, color: status.color }} />
                  </TableCell>
                  <TableCell align="right">
                    <RowActions name={row.label} viewHref={row.path} editHref={`/admin/pages/${row.key}`} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </ListCard>
  );
}

"use client";
// Shop → New Arrivals / Best Sellers in the dashboard: whether the website page fills itself or
// shows products the admin chose (a Shopify collection), with the one next step for each case.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import { ExternalLink, Hand, Sparkles } from "lucide-react";
import type { ShopListSlug } from "@/lib/content/shop-lists";
import { startShopList } from "../shop-list-actions";

const DARK = "#2B1F17";
const numericId = (gid: string) => gid.split("/").pop() ?? "";

export function ShopListView({ slug, title, path, automatic, collection }: {
  slug: ShopListSlug;
  title: string;
  path: string;
  automatic: string;
  collection: { id: string; title: string; productsCount: number; published: boolean } | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const handPicked = !!collection && collection.published;
  const editHref = collection ? `/admin/collections/${numericId(collection.id)}` : "";

  const setUp = () =>
    start(async () => {
      setError(null);
      const r = await startShopList(slug);
      if (r.ok) router.push(`/admin/collections/${numericId(r.id)}`);
      else setError(r.error);
    });

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 820 }}>
      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 1.5, flexWrap: "wrap", rowGap: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 17 }}>What the website shows now</Typography>
          <Chip
            size="small"
            icon={handPicked ? <Hand size={14} /> : <Sparkles size={14} />}
            label={handPicked ? "Products you chose" : "Fills itself"}
            sx={{ bgcolor: handPicked ? "#E8F3EC" : "#F3EFE9", color: handPicked ? "#1E6B3A" : "#6B4E37", fontWeight: 600 }}
          />
        </Stack>
        {handPicked ? (
          <Typography color="text.secondary">
            The {title} page shows the {collection.productsCount} product{collection.productsCount === 1 ? "" : "s"} in your
            “{collection.title}” collection. Add, remove or reorder them there.
          </Typography>
        ) : collection ? (
          <Typography color="text.secondary">
            The {title} page fills itself with {automatic}. Your “{collection.title}” collection ({collection.productsCount} product
            {collection.productsCount === 1 ? "" : "s"}) is hidden, so the website isn’t using it. Add products, then switch on
            “Show on website” to use it.
          </Typography>
        ) : (
          <Typography color="text.secondary">
            The {title} page fills itself with {automatic}. Nothing to do: new products appear on their own.
          </Typography>
        )}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2.5 }}>
          {collection ? (
            <Button component={Link} href={editHref} variant="contained" sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" } }}>
              {handPicked ? "Choose the products" : "Add products and show"}
            </Button>
          ) : (
            <Button onClick={setUp} disabled={pending} variant="contained" sx={{ bgcolor: DARK, "&:hover": { bgcolor: "#3A2B20" } }}>
              {pending ? "Setting up…" : "Choose the products myself"}
            </Button>
          )}
          <Button component="a" href={path} target="_blank" rel="noreferrer" variant="outlined" endIcon={<ExternalLink size={16} aria-hidden="true" />}>
            View on website
          </Button>
        </Stack>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </Paper>

      <Box sx={{ px: 0.5 }}>
        <Typography sx={{ fontWeight: 600, fontSize: 14, mb: 0.5 }}>How it works</Typography>
        <Typography color="text.secondary" sx={{ fontSize: 14 }}>
          {collection
            ? `To go back to filling itself, hide or delete the “${collection.title}” collection.`
            : `“Choose the products myself” makes a hidden “${title}” collection in Shopify and opens it. Add products, switch on “Show on website” and save: the ${title} page then shows exactly those products. Hide or delete it to go back to filling itself.`}
        </Typography>
      </Box>
    </Stack>
  );
}

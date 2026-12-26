"use client";
import { useEffect, useState, useTransition } from "react";
import { useEditorGuard } from "./useEditorGuard";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert, Avatar, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel,
  List, ListItem, ListItemAvatar, ListItemText, Paper, Stack, Switch, TextField as MuiTextField, Typography,
} from "@mui/material";
import { ArrowLeft, ExternalLink, Package } from "lucide-react";
import { htmlToText, type AdminCollection, type AdminProduct, type CollectionKind } from "@/lib/content/collections";
import { deleteCollection, saveCollection, searchCollectionProducts } from "../actions";
import { ImageField, Repeater, SelectField, TextField } from "./fields";
import { PageHeader } from "./PageHeader";

const numericId = (gid: string) => gid.split("/").pop() ?? "";

function ProductAvatar({ p }: { p: AdminProduct }) {
  return (
    <ListItemAvatar>
      <Avatar variant="rounded" src={p.imageUrl ?? undefined} alt="" sx={{ bgcolor: "action.hover", color: "text.secondary" }}>
        <Package size={18} aria-hidden="true" />
      </Avatar>
    </ListItemAvatar>
  );
}

/** Pick products by hand: the chosen list, plus a search to add more. */
function ProductPicker({ selected, onChange }: { selected: AdminProduct[]; onChange: (p: AdminProduct[]) => void }) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<AdminProduct[]>([]);
  const [status, setStatus] = useState<string | null>("Loading products…");

  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      setStatus("Searching…");
      const r = await searchCollectionProducts(term);
      if (!live) return;
      if (r.ok) {
        setResults(r.products);
        setStatus(r.products.length ? null : "No products match.");
      } else setStatus(r.error);
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term]);

  const chosen = new Set(selected.map((p) => p.id));

  return (
    <Stack spacing={2}>
      <Box>
        <Typography sx={{ fontWeight: 600, fontSize: 14, mb: 1 }}>Products in this collection ({selected.length})</Typography>
        {selected.length === 0 ? (
          <Typography color="text.secondary" sx={{ fontSize: 14 }}>None yet. Search below and click Add.</Typography>
        ) : (
          <Paper variant="outlined">
            <List dense disablePadding>
              {selected.map((p) => (
                <ListItem
                  key={p.id}
                  divider
                  secondaryAction={<Button color="error" onClick={() => onChange(selected.filter((x) => x.id !== p.id))}>Remove</Button>}
                >
                  <ProductAvatar p={p} />
                  <ListItemText primary={p.title} secondary={p.status !== "ACTIVE" ? `Status in Shopify: ${p.status.toLowerCase()}` : undefined} />
                </ListItem>
              ))}
            </List>
          </Paper>
        )}
      </Box>
      <Box>
        <MuiTextField label="Search products to add" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="e.g. safari" />
        {status && <Typography role="status" color="text.secondary" sx={{ fontSize: 14, mt: 1 }}>{status}</Typography>}
        {results.length > 0 && (
          <Paper variant="outlined" sx={{ mt: 1, maxHeight: 320, overflow: "auto" }}>
            <List dense disablePadding>
              {results.map((p) => (
                <ListItem
                  key={p.id}
                  divider
                  secondaryAction={
                    chosen.has(p.id)
                      ? <Typography color="text.secondary" sx={{ fontSize: 14, pr: 1 }}>Added</Typography>
                      : <Button onClick={() => onChange([...selected, p])}>Add</Button>
                  }
                >
                  <ProductAvatar p={p} />
                  <ListItemText primary={p.title} />
                </ListItem>
              ))}
            </List>
          </Paper>
        )}
      </Box>
    </Stack>
  );
}

export function CollectionEditor({ collection }: { collection: AdminCollection | null }) {
  const router = useRouter();
  const isNew = collection === null;
  const initialDescription = htmlToText(collection?.description ?? "");

  const [title, setTitle] = useState(collection?.title ?? "");
  const [description, setDescription] = useState(initialDescription);
  const [imageUrl, setImageUrl] = useState(collection?.imageUrl ?? "");
  const [imageAlt, setImageAlt] = useState(collection?.imageAlt ?? "");
  const [published, setPublished] = useState(collection?.published ?? true);
  const [kind, setKind] = useState<CollectionKind>(collection?.kind ?? "manual");
  const [products, setProducts] = useState<AdminProduct[]>(collection?.products ?? []);
  const [tagRules, setTagRules] = useState(collection?.tagRules.length ? collection.tagRules : [{ tag: "" }]);
  const [matchAll, setMatchAll] = useState(collection?.matchAll ?? true);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const membershipEditable = isNew || collection.membershipEditableHere;

  const form = { title, description, imageUrl, imageAlt, published, kind, products: products.map((p) => p.id), tagRules, matchAll };
  const guard = useEditorGuard(form);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setMessage({ kind: "err", text: "Title is required." });
    setMessage(null);
    startTransition(() => guard.once(async () => {
      const r = await saveCollection(collection?.id ?? null, {
        title,
        description,
        descriptionChanged: description !== initialDescription,
        imageUrl,
        imageAlt,
        published,
        kind,
        productIds: products.map((p) => p.id),
        tagRules: tagRules.filter((t) => t.tag.trim()),
        matchAll,
      });
      if (!r.ok) return setMessage({ kind: "err", text: r.error });
      guard.markSaved(form);
      if (isNew && r.id) {
        router.replace(`/admin/collections/${numericId(r.id)}`);
        return;
      }
      setMessage({ kind: "ok", text: r.message ?? "Saved." });
      router.refresh();
    }));
  }

  function confirmDelete() {
    if (!collection) return;
    setDeleteError(null);
    startTransition(async () => {
      const r = await deleteCollection(collection.id, typed);
      if (!r.ok) return setDeleteError(r.error);
      router.replace("/admin/collections");
      router.refresh();
    });
  }

  return (
    <Box component="form" onSubmit={save} noValidate>
      <PageHeader
        title={isNew ? "New collection" : collection.title}
        subtitle={isNew ? "Creates the collection in Shopify. It appears on the website once it is shown and has products." : "Saved straight into Shopify."}
        back={<Button component={Link} href="/admin/collections" startIcon={<ArrowLeft size={16} aria-hidden="true" />} sx={{ ml: -1, mb: 1 }}>Collections</Button>}
      />

      <Stack spacing={2}>
        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={3}>
            <TextField label="Title" required value={title} onChange={setTitle} help="Shown on the collection card and page, e.g. “Beach Vibes Collection”." />
            <TextField label="Description" multiline value={description} onChange={setDescription} help="A short line under the title. Leave a blank line between paragraphs." />
            <ImageField
              label="Collection image"
              value={imageUrl}
              onChange={setImageUrl}
              optional={isNew || !collection.imageUrl}
              help="Square images look best (at least 1000 × 1000 px). Used on the home page collection card."
            />
            <TextField label="Image description (alt text)" value={imageAlt} onChange={setImageAlt} help="Describe the photo for people using screen readers." />
            {!isNew && (
              <Button component="a" href={`/collections/${encodeURIComponent(collection.handle)}`} target="_blank" rel="noreferrer" endIcon={<ExternalLink size={16} aria-hidden="true" />} sx={{ alignSelf: "flex-start" }}>
                View on the website
              </Button>
            )}
          </Stack>
        </Paper>

        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={3}>
            <Typography variant="h2" component="h2" sx={{ fontSize: 20 }}>Products</Typography>
            {isNew ? (
              <SelectField<CollectionKind>
                label="How products are chosen"
                value={kind}
                onChange={setKind}
                options={[
                  { value: "manual", label: "I pick the products" },
                  { value: "smart", label: "Automatically, by product tag" },
                ]}
                help="This can't be changed after the collection is created (a Shopify rule)."
              />
            ) : (
              <Typography color="text.secondary">
                {kind === "smart" ? "Automatic: products with matching tags are added by Shopify." : "Products are picked by hand."}
              </Typography>
            )}

            {!membershipEditable ? (
              <Alert severity="info">
                {kind === "smart"
                  ? "This collection uses rules that can only be changed in Shopify Admin (for example price or product type). Everything else on this page can be edited here."
                  : "This collection has more than 250 products, so its products are managed in Shopify Admin. Everything else on this page can be edited here."}
              </Alert>
            ) : kind === "manual" ? (
              <ProductPicker selected={products} onChange={setProducts} />
            ) : (
              <>
                <Repeater
                  label="Rule"
                  items={tagRules}
                  onChange={setTagRules}
                  make={() => ({ tag: "" })}
                  max={10}
                  render={(r, update) => (
                    <TextField label="Product tag is" value={r.tag} onChange={(tag) => update({ tag })} placeholder="beach" help="Tags are set on each product in Shopify." />
                  )}
                />
                {tagRules.length > 1 && (
                  <SelectField<"all" | "any">
                    label="Products must match"
                    value={matchAll ? "all" : "any"}
                    onChange={(v) => setMatchAll(v === "all")}
                    options={[
                      { value: "all", label: "All of the rules" },
                      { value: "any", label: "Any of the rules" },
                    ]}
                  />
                )}
              </>
            )}
          </Stack>
        </Paper>

        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <FormControlLabel
            control={<Switch checked={published} onChange={(e) => setPublished(e.target.checked)} />}
            label="Show this collection on the website"
          />
        </Paper>

        {!isNew && (
          <Paper sx={{ p: { xs: 2, sm: 3 }, borderColor: "error.light" }}>
            <Typography sx={{ fontWeight: 700 }}>Delete collection</Typography>
            <Typography color="text.secondary" sx={{ fontSize: 14, my: 1 }}>
              Removes it from Shopify for good. The products themselves stay in the store. To take it off the website for now, switch it off above instead.
            </Typography>
            <Button color="error" variant="outlined" onClick={() => { setTyped(""); setDeleteError(null); setDeleting(true); }}>
              Delete from Shopify…
            </Button>
          </Paper>
        )}
      </Stack>

      <Box sx={{ position: "sticky", bottom: 0, mt: 2, pt: 2, pb: 2, background: (t) => `linear-gradient(transparent, ${t.palette.background.default} 30%)` }}>
        {message && <Alert severity={message.kind === "ok" ? "success" : "error"} role="status" sx={{ mb: 1.5 }}>{message.text}</Alert>}
        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" size="large" disabled={pending}>
            {pending ? "Saving…" : isNew ? "Create collection" : "Save"}
          </Button>
          <Button component={Link} href="/admin/collections" variant="outlined" size="large">Back to list</Button>
        </Stack>
      </Box>

      {collection && (
        <Dialog open={deleting} onClose={() => setDeleting(false)} fullWidth maxWidth="xs">
          <DialogTitle>Delete “{collection.title}”?</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>
              This deletes the collection from Shopify and can&apos;t be undone. Type its name to confirm.
            </DialogContentText>
            <MuiTextField label="Collection name" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
            {deleteError && <Alert severity="error" sx={{ mt: 2 }}>{deleteError}</Alert>}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleting(false)}>Cancel</Button>
            <Button color="error" variant="contained" disabled={pending || typed.trim() !== collection.title.trim()} onClick={confirmDelete}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}

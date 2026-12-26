"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { compareAtPrice } from "@/lib/pricing";
import { badgeOf } from "@/lib/products/listing";
import { TrendingUp, Star } from "lucide-react";
import { api } from "@/components/api/api";
import { groupProducts } from "@/utils/productGroup";
import { ProductCarouselSection } from "@/components/shop/ProductCarouselSection";
import { HeroSection } from "@/components/home/HeroSection";
import { ImageBanner } from "@/components/home/ImageBanner";
import { TestimonialsSection } from "@/components/home/TestimonialsSection";
import { CollectionsSection } from "@/components/home/CollectionsSection";
import { TickerStrip } from "@/components/home/TickerStrip";
import { JournalSection } from "@/components/home/JournalSection";
import { AboutSection } from "@/components/home/AboutSection";
import { JourneyBanner } from "@/components/home/JourneyBanner";
import { ImageGrid } from "@/components/home/ImageGrid";
import { TextBlock } from "@/components/home/TextBlock";
import { VideoRow } from "@/components/home/VideoRow";
import { rowLimit, type Section, type SectionData } from "@/lib/content/sections";
import { ProductLayoutSection } from "@/components/home/ProductLayoutSection";
import { safeHref } from "@/lib/content/links";
import { useSiteSettings } from "@/lib/settings/SiteSettingsProvider";
import { sortByCollectionOrder } from "@/lib/settings/site-settings";

// The page is a list of sections managed in /admin (see lib/content/sections.ts), drawn in
// order. Shopify data still loads in the browser through this app's /api routes, all in
// parallel; each section shows its own skeleton, error + Retry, or hides when empty.

// Shopify payloads from the /api routes are untyped JSON.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

type CollectionSection = {
  handle: string;
  title: string;
  products: Json[];
  error: boolean;
};

/** Collection rows name a Shopify handle, or a slot: the nth collection in the saved order. */
type CollectionRef = { handle?: string; slot?: number };

function collectionRefs(sections: Section[]): CollectionRef[] {
  return sections
    .filter((s): s is Section<"product_row"> => s.type === "product_row")
    .map((s) => s.data)
    .filter((d) => d.source === "collection")
    .map((d) => (d.collectionHandle ? { handle: d.collectionHandle } : { slot: d.collectionSlot ?? 0 }));
}

const refKey = (ref: CollectionRef) => (ref.handle ? `h:${ref.handle}` : `s:${ref.slot}`);

/** Hand-picked sections and their product ids, in order. */
function pickedRefs(sections: Section[]): { id: string; ids: string[] }[] {
  return sections
    .filter((s): s is Section<"product_row"> => s.type === "product_row")
    .filter((s) => s.data.source === "picked")
    .map((s) => ({ id: s.id, ids: s.data.productIds ?? [] }));
}

const IMAGE_BANNER_SIZES: Record<SectionData<"image_banner">["aspect"], { aspect: string; minHeightClass?: string }> = {
  hero: { aspect: "2000/695", minHeightClass: "min-h-[140px] sm:min-h-[250px] md:min-h-[400px] lg:min-h-[450px]" },
  wide: { aspect: "2000/923", minHeightClass: "min-h-[170px] sm:min-h-[290px] md:min-h-[350px] lg:min-h-[470px] xl:min-h-[590px] 2xl:min-h-[700px]" },
  strip: { aspect: "1536/454" },
};

const BACKGROUNDS: Record<SectionData<"product_row">["background"], string | undefined> = {
  sand: undefined, // ProductCarouselSection's default
  white: "#FFFFFF",
  image: undefined,
};

/** Shopify product node -> the shape groupProducts / ProductCarouselSection expect. */
function mapProductNode(node: Json) {
  const firstVariant = node.variants?.edges?.[0]?.node;
  const price = parseFloat(firstVariant?.price?.amount || "0");
  return {
    id: node.id,
    name: node.title,
    price,
    originalPrice: compareAtPrice(price, firstVariant?.compareAtPrice?.amount),
    image: node.images?.edges?.[0]?.node?.url || "",
    badge: badgeOf(node),
    category: node.productType || node.category || "Tops",
    productType: node.productType || node.category || "Tops",
    productTypeConfig: node.productTypeConfig,
    metafieldProductType: node.metafieldProductType,
    productTypeConfiguration: node.productTypeConfiguration,
    variants: node.variants,
    availableForSale: node.availableForSale,
    detailsField: node.detailsField,
    images: node.images,
    handle: node.handle,
    createdAt: node.createdAt || "",
  };
}

export default function HomeClient({ sections }: { sections: Section[] }) {
  // Collection order set in the dashboard (Settings → Website details).
  const { settings } = useSiteSettings();
  const collectionOrder = settings.collectionOrder;
  const orderKey = JSON.stringify(collectionOrder);
  const [loading, setLoading] = useState(true);
  const [collections, setCollections] = useState<Json[]>([]);
  const [collectionsError, setCollectionsError] = useState(false);
  const [newArrivals, setNewArrivals] = useState<Json[]>([]);
  const [bestSellers, setBestSellers] = useState<Json[]>([]);
  const [productsError, setProductsError] = useState(false);
  // Keyed by refKey(): the products of each collection row.
  const [collectionSections, setCollectionSections] = useState<Record<string, CollectionSection>>({});
  const [journalArticles, setJournalArticles] = useState<Json[]>([]);
  const [journalError, setJournalError] = useState(false);
  const requestId = useRef(0);
  // Which collections to load; a string so the loader only changes when the rows do.
  const refsKey = JSON.stringify(collectionRefs(sections));
  const pickedKey = JSON.stringify(pickedRefs(sections));
  // Keyed by section id: the products of each hand-picked section.
  const [pickedSections, setPickedSections] = useState<Record<string, { products: Json[]; error: boolean }>>({});

  const loadHomeData = useCallback(async () => {
    const id = ++requestId.current;
    const isCurrent = () => id === requestId.current;
    setLoading(true);

    // Mockup images only improve the card image; failing to load them is not an error.
    const mockupsPromise = api.mockups
      .get()
      .then((res: Json) => (res?.mockups || {}) as Record<string, string>)
      .catch((err: unknown) => {
        console.error("Failed to load mockups:", err);
        return {} as Record<string, string>;
      });

    const productsPromise = api.products
      .list(100)
      .then((res: Json) => ({ ok: true as const, items: (res?.products?.edges || []).map((e: Json) => mapProductNode(e.node)) }))
      .catch((err: unknown) => {
        console.error("Failed to load products:", err);
        return { ok: false as const, items: [] as Json[] };
      });

    const journalPromise = fetch("/api/journal?limit=3")
      .then((res) => {
        if (!res.ok) throw new Error(`Journal request failed: ${res.status}`);
        return res.json();
      })
      .then((data: Json) => ({ ok: true as const, items: (data?.articles || []) as Json[] }))
      .catch((err: unknown) => {
        console.error("Failed to load journal articles:", err);
        return { ok: false as const, items: [] as Json[] };
      });

    // Collections list, then each collection's products (all in parallel).
    const collectionsPromise = api.collections
      .list()
      .then((res: Json) => ({ ok: true as const, items: (res?.collections?.edges || []).map((e: Json) => e.node) as Json[] }))
      .catch((err: unknown) => {
        console.error("Failed to load collections:", err);
        return { ok: false as const, items: [] as Json[] };
      });

    const refs = JSON.parse(refsKey) as CollectionRef[];
    const collectionProductsPromise = collectionsPromise.then(({ items }) => {
      const ordered = sortByCollectionOrder(items, JSON.parse(orderKey) as string[]);
      return Promise.all(
        refs.map(async (ref) => {
          const col: Json = ref.handle ? items.find((c: Json) => c.handle === ref.handle) ?? { handle: ref.handle } : ordered[ref.slot ?? 0];
          if (!col?.handle) return null; // Fewer collections than slots: the row hides.
          try {
            const res = await api.collections.getByHandle(col.handle, 24);
            const edges = res?.collectionByHandle?.products?.edges || [];
            return {
              key: refKey(ref),
              handle: col.handle as string,
              title: (res?.collectionByHandle?.title || col.title || col.handle) as string,
              raw: edges.map((e: Json) => mapProductNode(e.node)) as Json[],
              error: false,
            };
          } catch (err) {
            console.error(`Error loading collection products for ${col.handle}:`, err);
            return { key: refKey(ref), handle: col.handle as string, title: (col.title || col.handle) as string, raw: [] as Json[], error: true };
          }
        })
      );
    });

    // Same as the New Arrivals and Best Sellers pages: only the products the admin selected
    // for them. Until some are selected the list is empty and its row hides.
    const listPromise = (kind: "new" | "best") =>
      fetch(`/api/products?list=${kind}&chosen=1&first=24`)
        .then((res) => {
          if (!res.ok) throw new Error(`${kind} list request failed: ${res.status}`);
          return res.json();
        })
        .then((data: Json) => ({ ok: true as const, items: (data?.products?.edges || []).map((e: Json) => mapProductNode(e.node)) as Json[] }))
        .catch((err: unknown) => {
          console.error(`Failed to load the ${kind} list:`, err);
          return { ok: false as const, items: [] as Json[] };
        });

    // Hand-picked sections: exactly the chosen products, in the chosen order.
    const pickedPromise = Promise.all(
      (JSON.parse(pickedKey) as { id: string; ids: string[] }[]).map(async (ref) => {
        if (ref.ids.length === 0) return { id: ref.id, raw: [] as Json[], error: false };
        try {
          const res = await fetch(`/api/products?ids=${ref.ids.map(encodeURIComponent).join(",")}`);
          if (!res.ok) throw new Error(`Picked products request failed: ${res.status}`);
          const data: Json = await res.json();
          return { id: ref.id, raw: (data?.products?.edges || []).map((e: Json) => mapProductNode(e.node)) as Json[], error: false };
        } catch (err) {
          console.error("Failed to load picked products:", err);
          return { id: ref.id, raw: [] as Json[], error: true };
        }
      }),
    );

    const [mockups, products, journal, cols, colProducts, newList, bestList, picked] = await Promise.all([
      mockupsPromise,
      productsPromise,
      journalPromise,
      collectionsPromise,
      collectionProductsPromise,
      listPromise("new"),
      listPromise("best"),
      pickedPromise,
    ]);
    if (!isCurrent()) return;

    // Each section shows its own number of these (see rowLimit).
    const arrivals = groupProducts(newList.items, mockups);
    const sellers = groupProducts(bestList.items, mockups);
    // Each picked product keeps its own spot: colours of one design aren't merged into one card here.
    setPickedSections(Object.fromEntries(picked.map((p) => [p.id, { products: p.raw.flatMap((x) => groupProducts([x], mockups)), error: p.error }])));

    setProductsError(!products.ok || !newList.ok || !bestList.ok);
    setNewArrivals(arrivals);
    setBestSellers(sellers);
    setCollectionsError(!cols.ok);
    setCollections(cols.items);
    const byKey: Record<string, CollectionSection> = {};
    for (const c of colProducts) {
      if (!c) continue;
      // An empty collection falls back to products whose type matches its handle.
      const source = c.raw.length > 0 || c.error
        ? c.raw
        : products.items.filter((p: Json) => p.category?.toLowerCase() === c.handle.toLowerCase());
      byKey[c.key] = { handle: c.handle, title: c.title, error: c.error, products: groupProducts(source, mockups) };
    }
    setCollectionSections(byKey);
    setJournalError(!journal.ok);
    setJournalArticles(journal.items);
    setLoading(false);
  }, [refsKey, orderKey, pickedKey]);

  useEffect(() => {
    // Data fetching on mount; state is set after the requests resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadHomeData();
  }, [loadHomeData]);

  const retry = useCallback(() => {
    void loadHomeData();
  }, [loadHomeData]);

  const renderProductRow = (section: Section<"product_row">) => {
    const d = section.data;
    const style = {
      backgroundColor: BACKGROUNDS[d.background],
      backgroundImage: d.background === "image" && d.backgroundImage ? d.backgroundImage : undefined,
    };
    const layout = d.layout ?? "scroll";

    let row: { title: string; products: Json[]; error: boolean; viewAll?: string; icon?: typeof Star } | null = null;
    if (d.source === "picked") {
      const picked = pickedSections[section.id];
      // Hand-picked products are shown in full, in the chosen order.
      row = { title: d.title, products: picked?.products ?? [], error: picked?.error ?? false };
    } else if (d.source === "new" || d.source === "best") {
      const isNew = d.source === "new";
      row = {
        title: d.title || (isNew ? "New Arrivals" : "Bestsellers"),
        products: (isNew ? newArrivals : bestSellers).slice(0, rowLimit(d)),
        error: productsError,
        viewAll: isNew ? "/shop/new-arrivals" : "/shop/best-sellers",
        icon: isNew ? Star : TrendingUp,
      };
    } else {
      const ref: CollectionRef = d.collectionHandle ? { handle: d.collectionHandle } : { slot: d.collectionSlot ?? 0 };
      const col = collectionSections[refKey(ref)];
      if (!col) return null;
      row = {
        title: d.title || col.title,
        products: col.products.slice(0, rowLimit(d)),
        error: col.error,
        viewAll: `/collections/${encodeURIComponent(col.handle)}`,
      };
    }

    if (layout !== "scroll") {
      return (
        <ProductLayoutSection
          key={section.id}
          layout={layout}
          title={row.title}
          products={row.products}
          loading={loading}
          error={row.error}
          onRetry={retry}
          viewAllLink={row.viewAll}
          {...style}
        />
      );
    }
    // A hand-picked scroll row with nothing to show (all removed from the store) hides.
    if (d.source === "picked" && !loading && !row.error && row.products.length === 0) return null;
    return (
      <ProductCarouselSection
        key={section.id}
        icon={row.icon}
        title={row.title}
        products={row.products}
        loading={loading}
        error={row.error}
        onRetry={retry}
        viewAllLink={row.viewAll}
        viewAllText={row.viewAll ? "VIEW ALL" : undefined}
        {...style}
      />
    );
  };

  const renderSection = (section: Section) => {
    switch (section.type) {
      case "hero_slider": {
        const { slides } = section.data as SectionData<"hero_slider">;
        return (
          <HeroSection
            key={section.id}
            slides={slides.map((sl, i) => ({
              id: `${section.id}-${i}`,
              title: sl.title,
              desktopImage: sl.image,
              mobileImage: sl.mobileImage || undefined,
              alt: sl.alt,
              href: safeHref(sl.href),
            }))}
          />
        );
      }
      case "image_banner": {
        const d = section.data as SectionData<"image_banner">;
        return (
          <ImageBanner
            key={section.id}
            image={d.image}
            mobileImage={d.mobileImage || undefined}
            href={safeHref(d.href)}
            label={d.label}
            alt={d.alt}
            {...IMAGE_BANNER_SIZES[d.aspect]}
          />
        );
      }
      case "image_grid":
        return <ImageGrid key={section.id} {...(section.data as SectionData<"image_grid">)} />;
      case "text_block":
        return <TextBlock key={section.id} {...(section.data as SectionData<"text_block">)} />;
      case "video_row":
        return <VideoRow key={section.id} {...(section.data as SectionData<"video_row">)} />;
      case "product_row":
        return renderProductRow(section as Section<"product_row">);
      case "collections_grid":
        return (
          <CollectionsSection
            key={section.id}
            {...(section.data as SectionData<"collections_grid">)}
            order={collectionOrder}
            collections={collections}
            loading={loading}
            error={collectionsError}
            onRetry={retry}
          />
        );
      case "ticker":
        return <TickerStrip key={section.id} {...(section.data as SectionData<"ticker">)} />;
      case "testimonials":
        // Hidden until real reviews are connected (see TestimonialsSection).
        return <TestimonialsSection key={section.id} bgTint />;
      case "journal":
        return <JournalSection key={section.id} journalArticles={journalArticles} loading={loading} error={journalError} onRetry={retry} />;
      case "about":
        return <AboutSection key={section.id} {...(section.data as SectionData<"about">)} />;
      case "journey_banner":
        return <JourneyBanner key={section.id} {...(section.data as SectionData<"journey_banner">)} />;
      default:
        return null;
    }
  };

  return (
    <div>
      <h1 className="sr-only">Nomadica: travel-inspired apparel</h1>
      {sections.map(renderSection)}
    </div>
  );
}

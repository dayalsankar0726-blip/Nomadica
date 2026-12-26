// lib/content/demo-catalog.ts
//
// The website's sample catalogue, from one place.
//
// On a developer's computer without Shopify keys (`next dev`, no Storefront token) the
// website shows the SAME in-memory shop the demo dashboard edits (lib/content/demo-*.ts):
// publish, unpublish, a new price or picture, a product added to a collection or an article
// hidden in /admin shows on the local site on the next page load. Only active, published
// products and published collections/articles appear; drafts stay hidden.
//
// Everywhere else (the Vercel demo preview without keys) the fixed samples in
// utils/mockData.ts and lib/shopify/journal.ts are used, exactly as before.
//
// The functions here turn the dashboard's shapes into the Storefront shapes the website
// already reads (SampleProductNode / SampleCollectionNode / ShopifyArticle).
import {
  MOCK_COLLECTIONS, MOCK_PRODUCTS, formatCollectionGraphQL, formatProductGraphQL,
  type MockProduct, type SampleCollectionNode, type SampleProductNode,
} from '@/utils/mockData';
import { devSamplesEnabled } from '@/lib/devMocks';
import type { ShopifyArticle } from '@/lib/shopify/journal';
import type { AdminProductDetail } from './products';
import { photoKey, type StoredDetails } from '@/lib/products/details';
import type { AdminArticle } from './articles';
import { summaryToText } from './articles';
import { htmlToText } from './collections';
import { demoAllowed } from './demo';
import { colourCode, demoProductExtras, demoProductStore } from './demo-products';
import { demoCollectionEntries } from './demo-collections';
import { demoArticleStore } from './demo-articles';

/** True when the website should read the demo dashboard's shop (development, no Storefront keys). */
export function demoCatalogActive(): boolean {
  return demoAllowed() && devSamplesEnabled();
}

// ---------------------------------------------------------------------------
// Products and collections
// ---------------------------------------------------------------------------

/**
 * The id the website uses for a demo product: the number at the end of the admin id
 * ("gid://shopify/Product/3" → "3"), the same ids the old sample products had, so carts and
 * wishlists saved in cookies keep working.
 */
export const storefrontProductId = (adminId: string) => adminId.split('/').pop() ?? adminId;

/** Accepts "3" or "gid://shopify/Product/3". */
const sameProduct = (a: string, b: string) => storefrontProductId(a) === storefrontProductId(b);

const visible = (p: AdminProductDetail) => p.status === 'ACTIVE' && p.published;

const money = (amount: number) => ({ amount: amount.toFixed(2), currencyCode: 'INR' });

type Entry = ReturnType<typeof demoCollectionEntries>[number];

function toProductNode(p: AdminProductDetail, collections: Entry[]): SampleProductNode {
  const extras = demoProductExtras(p.id);
  const optionIndex = (name: string) => p.options.findIndex((o) => o.name.trim().toLowerCase() === name);
  const sizeAt = optionIndex('size');
  const colourAt = Math.max(optionIndex('color'), optionIndex('colour'));
  const first = p.variants[0];
  const price = Number(first?.price ?? 0) || 0;
  const was = Number(first?.compareAtPrice || 0) || 0;
  const colourPhoto = (colour?: string) => (colour ? p.images.find((img) => img.colour?.toLowerCase() === colour.toLowerCase())?.url : undefined);
  const details: StoredDetails = {
    colours: p.colours ?? [],
    photos: Object.fromEntries(p.images.flatMap((img) => (img.id && img.colour ? [[photoKey(img.id), img.colour]] : []))),
    ...(p.sizeChart !== undefined ? { sizeChart: p.sizeChart } : {}),
    limited: p.limited ?? null,
  };
  return {
    detailsField: { value: JSON.stringify(details) },
    media: { nodes: p.images.map((img) => ({ id: img.id ?? '', image: { url: img.url } })) },
    id: storefrontProductId(p.id),
    title: p.title,
    description: p.description,
    handle: p.handle,
    category: extras?.category ?? p.productType ?? '',
    productType: p.productType || extras?.category || 'Tops',
    collections: {
      edges: collections
        .filter((c) => c.productIds.includes(p.id))
        .map((c) => ({ node: { title: c.title, handle: c.handle } })),
    },
    badge: extras?.badge,
    rating: extras?.rating ?? 0,
    reviews: extras?.reviews ?? 0,
    materials: extras?.materials ?? '',
    sizes: sizeAt >= 0 ? [...p.options[sizeAt].values] : [],
    colors: colourAt >= 0 ? p.options[colourAt].values.map(colourCode) : [],
    price,
    originalPrice: was > price ? was : undefined,
    createdAt: p.createdAt,
    images: { edges: p.images.map((img) => ({ node: { url: img.url, altText: img.alt || p.title } })) },
    variants: {
      edges: p.variants.map((v, k) => {
        const vPrice = Number(v.price) || 0;
        const vWas = Number(v.compareAtPrice || 0) || 0;
        return {
          node: {
            id: v.id ?? `${p.id}-variant-${k}`,
            title: v.options.join(' / ') || 'Default Title',
            selectedOptions: p.options.map((o, i) => ({ name: o.name, value: v.options[i] ?? '' })).filter((o) => o.value),
            price: money(vPrice),
            compareAtPrice: vWas > vPrice ? money(vWas) : null,
            available: v.stock > 0,
            image: colourPhoto(v.options[colourAt]) ? { url: colourPhoto(v.options[colourAt])! } : null,
          },
        };
      }),
    },
    tags: [...p.tags],
    vendor: p.vendor,
    options: p.options.map((o) => ({ name: o.name, values: [...o.values] })),
  };
}

/** Published demo collections, newest data, with the ids of their products. */
const publishedCollections = () => demoCollectionEntries().filter((c) => c.published);

/** Active, published demo products in the dashboard's order, as the website shows them. */
export function demoStorefrontProducts(): SampleProductNode[] {
  const collections = publishedCollections();
  return demoProductStore().filter(visible).map((p) => toProductNode(p, collections));
}

function toCollectionNode(c: Entry, products: SampleProductNode[]): SampleCollectionNode {
  const byId = new Map(products.map((p) => [p.id, p]));
  return {
    id: c.id,
    title: c.title,
    handle: c.handle,
    description: htmlToText(c.description),
    image: { url: c.imageUrl ?? '', altText: c.imageAlt || c.title },
    products: {
      edges: c.productIds
        .map((id) => byId.get(storefrontProductId(id)))
        .filter((p): p is SampleProductNode => !!p)
        .map((node) => ({ node })),
    },
  };
}

/** Published demo collections with their visible products. */
export function demoStorefrontCollections(): SampleCollectionNode[] {
  const products = demoStorefrontProducts();
  return publishedCollections().map((c) => toCollectionNode(c, products));
}

// ---------------------------------------------------------------------------
// The one switch the website reads: demo shop in development, fixed samples otherwise
// ---------------------------------------------------------------------------

/** All sample products the website may show. */
export function sampleProductNodes(): SampleProductNode[] {
  return demoCatalogActive() ? demoStorefrontProducts() : MOCK_PRODUCTS.map(formatProductGraphQL);
}

/** One sample product by website id ("3") or admin id (gid). */
export function sampleProductById(id: string): SampleProductNode | null {
  return sampleProductNodes().find((p) => sameProduct(p.id, id)) ?? null;
}

export function sampleProductByHandle(handle: string): SampleProductNode | null {
  return sampleProductNodes().find((p) => p.handle === handle) ?? null;
}

/** All sample collections the website may show, with their products. */
export function sampleCollectionNodes(): SampleCollectionNode[] {
  return demoCatalogActive() ? demoStorefrontCollections() : MOCK_COLLECTIONS.map(formatCollectionGraphQL);
}

export function sampleCollectionByHandle(handle: string): SampleCollectionNode | null {
  return sampleCollectionNodes().find((c) => c.handle === handle) ?? null;
}

export function sampleCollectionById(id: string): SampleCollectionNode | null {
  return sampleCollectionNodes().find((c) => c.id === id) ?? null;
}

// ---------------------------------------------------------------------------
// Journal
// ---------------------------------------------------------------------------

function toArticle(a: AdminArticle): ShopifyArticle {
  return {
    id: a.id,
    title: a.title,
    handle: a.handle,
    excerpt: summaryToText(a.summary),
    contentHtml: a.body,
    publishedAt: a.publishedAt ?? a.updatedAt,
    authorV2: { name: a.author || 'Nomadica' },
    image: { url: a.imageUrl ?? '', altText: a.imageAlt || a.title },
    tags: [...a.tags],
  };
}

/** Published demo articles, newest first, as the Journal shows them. */
export function demoJournalArticles(): ShopifyArticle[] {
  return demoArticleStore()
    .filter((a) => a.published)
    .map(toArticle)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/**
 * Sample products in the older flat shape the bag, wishlist and search use
 * (`MockProduct`), from the same source as everything else on the website.
 */
export function sampleFlatProducts(): MockProduct[] {
  return sampleProductNodes().map((n) => {
    const images = n.images.edges.map((e) => e.node.url);
    return {
      id: storefrontProductId(n.id),
      name: n.title,
      price: n.price,
      originalPrice: n.originalPrice,
      image: images[0] ?? '',
      hoverImage: images[1],
      badge: n.badge,
      category: n.category,
      productType: n.productType,
      handle: n.handle,
      description: n.description,
      materials: n.materials,
      sizes: n.sizes,
      colors: n.colors,
      images,
      rating: n.rating,
      reviews: n.reviews,
      createdAt: n.createdAt,
    };
  });
}

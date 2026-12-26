import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProductByHandle, getAllStorefrontProducts, getProductTypeMockups, getProductRecommendations } from "@/lib/shopify/products";
import { constructMetadata } from "@/lib/seo/metadata";
import { getProductSchema } from "@/lib/schema/product";
import { getBreadcrumbSchema } from "@/lib/schema/breadcrumb";
import JsonLd from "@/components/seo/JsonLd";
import ProductDetailClient from "@/app/shop/product-details/ProductDetailClient";
import { parseProduct } from "@/utils/productGroup";
import { getSizeCharts } from "@/lib/content/size-charts";
import { shopListOf } from "@/lib/content/shop-lists";

interface PageProps {
  params: Promise<{ handle: string }>;
  /** ?colour=White opens the product in that colour. */
  searchParams: Promise<{ colour?: string | string[] }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const product = await getProductByHandle(handle);

  if (!product) {
    return constructMetadata({
      title: "Product Not Found - Nomadica",
      description: "The requested product could not be found.",
      path: `/products/${handle}`,
      noIndex: true,
    });
  }

  const parsed = parseProduct({ name: product.title, colors: product.colors });
  const title = `${parsed.baseName || product.title} - Nomadica`;
  const description = product.description || `Shop ${product.title} at Nomadica. Premium travel-inspired apparel designed for exploration.`;
  const image = product.images?.edges?.[0]?.node?.url || "/opengraph-image.jpg";

  return constructMetadata({
    title,
    description,
    path: `/products/${handle}`,
    ogImage: image,
  });
}

export default async function ProductPage({ params, searchParams }: PageProps) {
  const { handle } = await params;
  const { colour } = await searchParams;
  const [product, allEdges, mockups, sizeCharts] = await Promise.all([
    getProductByHandle(handle),
    getAllStorefrontProducts(50),
    getProductTypeMockups(),
    getSizeCharts(),
  ]);

  if (!product) {
    notFound();
  }

  // Shopify's own related products (no stock photos: mockups come only from the store).
  const related = await getProductRecommendations(product.id);

  const collection = product.collections?.edges?.find((e: { node: { handle: string } }) => !shopListOf(e.node.handle))?.node;
  const productSchema = getProductSchema(product);
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "Shop", path: "/shop" },
    ...(collection?.handle ? [{ name: collection.title, path: `/collections/${collection.handle}` }] : []),
    { name: product.title, path: `/products/${handle}` },
  ]);

  return (
    <>
      <JsonLd schema={productSchema} />
      <JsonLd schema={breadcrumbSchema} />
      <ProductDetailClient
        key={handle}
        initialProduct={product}
        initialAllEdges={allEdges}
        initialMockupLookup={mockups}
        initialRelated={related}
        sizeCharts={sizeCharts}
        initialColour={typeof colour === "string" ? colour : undefined}
      />
    </>
  );
}

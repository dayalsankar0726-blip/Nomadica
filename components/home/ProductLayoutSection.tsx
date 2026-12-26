"use client";
// A home page "Products" section in one of the ready-made layouts the dashboard offers.
// (The fourth, "Horizontal scroll", is ProductCarouselSection.)
//  - grid:      even rows of product cards, 4 across on a computer, 2 on a phone;
//  - bento:     the first product as a large photo tile, the next ones as cards around it;
//  - spotlight: the first product large, with a short list of the next 4 beside it.
// Products come in grouped (utils/productGroup.ts), the same as every other product list.
/* eslint-disable @typescript-eslint/no-explicit-any -- grouped product objects are untyped across the shop */
import Link from "next/link";
import Image from "next/image";
import ProductCard from "@/components/shop/ProductCard";
import { ProductCardSkeleton } from "@/components/ui/Skeleton";
import { SOLD_OUT_PHOTO, SoldOutLabel } from "@/components/shop/SoldOutLabel";
import { formatINR } from "@/lib/pricing";
import type { ProductLayout } from "@/lib/content/sections";

type Props = {
  layout: Exclude<ProductLayout, "scroll">;
  title: string;
  products: any[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  viewAllLink?: string;
  backgroundColor?: string;
  backgroundImage?: string;
};

const hrefOf = (p: any) => p.href || (p.handle ? `/products/${p.handle}` : "/shop");
const nameOf = (p: any) => p.displayName || p.name || "Product";

/** A large photo tile with the name and price on it (bento and spotlight). */
function FeatureTile({ product, priority }: { product: any; priority?: boolean }) {
  const name = nameOf(product);
  const onSale = product.originalPrice && product.originalPrice > product.price;
  return (
    <Link href={hrefOf(product)} className="pls-feature" aria-label={`${name}, ${formatINR(product.price)}${product.soldOut ? ", sold out" : ""}`}>
      {product.image && (
        <Image src={product.image} alt="" fill priority={priority} sizes="(min-width: 1024px) 50vw, 100vw" style={{ objectFit: "cover", ...(product.soldOut ? SOLD_OUT_PHOTO : {}) }} />
      )}
      <span aria-hidden="true" className="pls-feature-shade" />
      {product.soldOut && <SoldOutLabel />}
      <span className="pls-feature-text">
        {product.badge && <span className="pls-badge">{product.badge}</span>}
        <span className="pls-feature-name">{name}</span>
        <span className="pls-feature-price">
          {formatINR(product.price)}
          {onSale && <s style={{ opacity: 0.75, marginLeft: 8, fontWeight: 400 }}>{formatINR(product.originalPrice)}</s>}
        </span>
        <span className="pls-feature-cta">{product.soldOut ? "View product" : "Shop now"}</span>
      </span>
    </Link>
  );
}

/** A compact row: photo, name and price (the spotlight list). */
function ListRow({ product }: { product: any }) {
  const name = nameOf(product);
  return (
    <li>
      <Link href={hrefOf(product)} className="pls-row">
        <span className="pls-row-img">
          {product.image && <Image src={product.image} alt="" fill sizes="96px" style={{ objectFit: "cover", ...(product.soldOut ? SOLD_OUT_PHOTO : {}) }} />}
          {product.soldOut && <SoldOutLabel small />}
        </span>
        <span style={{ minWidth: 0 }}>
          <span className="pls-row-name">{name}</span>
          <span className="pls-row-price">{formatINR(product.price)}</span>
        </span>
      </Link>
    </li>
  );
}

/**
 * How each bento item sits on a computer (4 columns), so every row is full whatever the count:
 * the first product is a 2 × 2 photo tile with up to 4 cards beside it, then rows of 4 cards.
 * Where a row would come up short, products become wider photo tiles to close the gap.
 * On a phone (2 columns) the first is full width, then cards in pairs; a lone last card is full width.
 */
export function bentoPlan(count: number): { cls: string; tile: boolean }[] {
  if (count <= 0) return [];
  const plan: { cls: string; tile: boolean }[] = [{ cls: "pls-big", tile: true }];
  const beside = Math.min(count - 1, 4);
  // Beside the big tile: 4 cells (2 × 2).
  if (beside === 1) plan.push({ cls: "pls-c2 pls-r2", tile: true });
  else if (beside === 2) plan.push({ cls: "pls-c2", tile: true }, { cls: "pls-c2", tile: true });
  else if (beside === 3) plan.push({ cls: "", tile: false }, { cls: "", tile: false }, { cls: "pls-c2", tile: true });
  else if (beside === 4) plan.push(...Array.from({ length: 4 }, () => ({ cls: "", tile: false })));
  // Below it: full rows of 4 cards; a short last row gets wide tiles.
  let left = count - 1 - beside;
  while (left > 0) {
    const row = Math.min(left, 4);
    if (row === 4) plan.push(...Array.from({ length: 4 }, () => ({ cls: "", tile: false })));
    else if (row === 3) plan.push({ cls: "pls-c2", tile: true }, { cls: "", tile: false }, { cls: "", tile: false });
    else if (row === 2) plan.push({ cls: "pls-c2", tile: true }, { cls: "pls-c2", tile: true });
    else plan.push({ cls: "pls-c4", tile: true });
    left -= row;
  }
  // Phone: everything after the big tile goes in pairs; an odd one out takes the full width.
  if ((count - 1) % 2 === 1) plan[plan.length - 1] = { ...plan[plan.length - 1], cls: `${plan[plan.length - 1].cls} pls-m2`.trim() };
  return plan;
}

export function ProductLayoutSection({ layout, title, products, loading, error, onRetry, viewAllLink, backgroundColor, backgroundImage }: Props) {
  if (!loading && !error && products.length === 0) return null;
  const items = layout === "spotlight" ? products.slice(0, 5) : products;
  const [first, ...rest] = items;

  return (
    <section
      aria-label={title || undefined}
      style={{
        backgroundColor: backgroundImage ? undefined : backgroundColor || "#FAF9F7",
        backgroundImage: backgroundImage ? `url(${backgroundImage})` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
        padding: "2rem 1.5rem",
        borderBottom: "1px solid rgba(30,30,30,0.05)",
      }}
    >
      <style>{`
        .pls-grid { display: grid; gap: 1rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
        @media (min-width: 768px) { .pls-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.25rem; } }
        @media (min-width: 1024px) { .pls-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.5rem; } }

        .pls-bento { display: grid; gap: 1rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .pls-bento > .pls-big, .pls-bento > .pls-m2 { grid-column: span 2; }
        .pls-bento > .pls-tile { position: relative; min-height: 260px; }
        .pls-bento > .pls-big { min-height: 420px; }
        @media (min-width: 1024px) {
          .pls-bento { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.5rem; grid-auto-flow: dense; }
          .pls-bento > .pls-tile { min-height: 340px; }
          .pls-bento > .pls-m2 { grid-column: auto; }
          .pls-bento > .pls-c2 { grid-column: span 2; }
          .pls-bento > .pls-c4 { grid-column: span 4; }
          .pls-bento > .pls-r2 { grid-row: span 2; }
          .pls-bento > .pls-big { grid-column: 1 / span 2; grid-row: span 2; min-height: 560px; }
        }

        .pls-spot { display: grid; gap: 1.5rem; grid-template-columns: minmax(0, 1fr); }
        .pls-spot > .pls-big { min-height: 440px; }
        @media (min-width: 1024px) { .pls-spot { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } .pls-spot > .pls-big { min-height: 560px; } }

        .pls-big { position: relative; }
        .pls-feature { position: absolute; inset: 0; display: block; overflow: hidden; border-radius: 6px; background: #EFE7DD; color: #fff; text-decoration: none; }
        .pls-feature img { transition: transform 0.5s ease; }
        .pls-feature:hover img { transform: scale(1.04); }
        .pls-feature:focus-visible { outline: 3px solid #6B4E37; outline-offset: 3px; }
        .pls-feature-shade { position: absolute; inset: 0; background: linear-gradient(to top, rgba(20,16,12,0.72), rgba(20,16,12,0) 55%); }
        .pls-feature-text { position: absolute; left: 0; right: 0; bottom: 0; padding: clamp(1.25rem, 3vw, 2rem); display: flex; flex-direction: column; gap: 0.35rem; }
        .pls-feature-name { font-family: 'Playfair Display', serif; font-size: clamp(1.5rem, 3vw, 2.25rem); line-height: 1.15; font-weight: 700; }
        .pls-feature-price { font-size: 1.05rem; font-weight: 600; }
        .pls-feature-cta { margin-top: 0.5rem; align-self: flex-start; font-size: 0.8125rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; border-bottom: 2px solid #fff; padding-bottom: 2px; }
        .pls-badge { align-self: flex-start; background: #fff; color: #1E1E1E; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; padding: 0.3rem 0.6rem; border-radius: 3px; }

        .pls-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
        .pls-row { display: flex; gap: 1rem; align-items: center; padding: 0.75rem; border-radius: 6px; background: #fff; border: 1px solid rgba(0,0,0,0.06); text-decoration: none; color: #1E1E1E; min-height: 44px; transition: border-color 0.2s ease; }
        .pls-row:hover { border-color: #6B4E37; }
        .pls-row:focus-visible { outline: 3px solid #6B4E37; outline-offset: 2px; }
        .pls-row-img { position: relative; width: 84px; aspect-ratio: 750 / 978; flex-shrink: 0; border-radius: 4px; overflow: hidden; background: #F3EFE9; }
        .pls-row-name { display: block; font-weight: 600; font-size: 0.95rem; line-height: 1.35; overflow-wrap: anywhere; }
        .pls-row-price { display: block; margin-top: 0.25rem; font-size: 0.9rem; color: #6B4E37; font-weight: 600; }
        .pls-viewall { background-color: #6B4E37; transition: background-color 0.2s ease; }
        .pls-viewall:hover { background-color: #553D2B; }
        .pls-viewall:focus-visible { outline: 2px solid #6B4E37; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { .pls-feature img, .pls-row { transition: none; } .pls-feature:hover img { transform: none; } }
      `}</style>
      <div style={{ maxWidth: "1400px", margin: "0 auto" }}>
        {(title || viewAllLink) && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem 1rem", marginBottom: "2rem" }}>
            {title ? (
              <h2 style={{ fontFamily: "'Playfair Display', sans-serif", fontSize: "clamp(1.625rem, 5vw, 2.25rem)", fontWeight: 700, color: "#111111", letterSpacing: "-0.5px", lineHeight: 1.2, margin: 0, overflowWrap: "anywhere" }}>
                {title}
              </h2>
            ) : <span />}
            {viewAllLink && !error && (
              <Link
                href={viewAllLink}
                className="pls-viewall"
                aria-label={`View all ${title}`.trim()}
                style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "#fff", textDecoration: "none", borderRadius: 4, padding: "0.625rem 1.75rem", fontSize: "0.8125rem", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase" }}
              >
                View all
              </Link>
            )}
          </div>
        )}

        {error ? (
          <div role="alert" style={{ padding: "2rem 1rem", textAlign: "center", color: "rgba(30,30,30,0.75)" }}>
            <p style={{ margin: "0 0 1rem" }}>We couldn’t load these products.</p>
            {onRetry && (
              <button type="button" onClick={onRetry} style={{ minHeight: 44, padding: "0 1.5rem", border: "1px solid #6B4E37", borderRadius: 4, background: "#fff", color: "#6B4E37", fontWeight: 600, cursor: "pointer" }}>
                Try again
              </button>
            )}
          </div>
        ) : loading ? (
          <div className="pls-grid" aria-busy="true" aria-label="Loading products">
            {Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : layout === "grid" ? (
          <div className="pls-grid">
            {items.map((p) => <ProductCard key={p.groupKey || p.id} {...p} />)}
          </div>
        ) : layout === "bento" ? (
          <div className="pls-bento">
            {bentoPlan(items.length).map((slot, i) => {
              const p = items[i];
              const key = p.groupKey || p.id;
              return slot.tile ? (
                <div key={key} className={`pls-tile ${slot.cls}`}><FeatureTile product={p} priority={i === 0} /></div>
              ) : (
                <div key={key} className={slot.cls || undefined} style={{ minWidth: 0 }}><ProductCard {...p} /></div>
              );
            })}
          </div>
        ) : (
          <div className="pls-spot">
            <div className="pls-big"><FeatureTile product={first} /></div>
            {rest.length > 0 && (
              <ul className="pls-list" aria-label={title ? `More from ${title}` : "More products"}>
                {rest.map((p) => <ListRow key={p.groupKey || p.id} product={p} />)}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

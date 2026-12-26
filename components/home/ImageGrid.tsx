import Link from "next/link";
import Image from "next/image";
import type { SectionData } from "@/lib/content/sections";
import { safeHref } from "@/lib/content/links";

/** 2 to 4 linked images side by side; stacks on phones. Managed in /admin. */
export function ImageGrid({ title, tiles }: SectionData<"image_grid">) {
  return (
    <section className="image-grid" aria-label={title || undefined}>
      {title && <h2 className="image-grid-title">{title}</h2>}
      <div className="image-grid-tiles" data-count={tiles.length}>
        {tiles.map((tile, i) => (
          <Link key={i} href={safeHref(tile.href)} className="image-grid-tile">
            <span className="image-grid-media">
              <Image src={tile.image} alt={tile.alt} fill sizes="(max-width: 767px) 100vw, 33vw" style={{ objectFit: "cover" }} />
            </span>
            {tile.caption && <span className="image-grid-caption">{tile.caption}</span>}
          </Link>
        ))}
      </div>
      <style>{`
        .image-grid { padding: 4rem 1.5rem; background: #FFFFFF; }
        .image-grid-title { max-width: 1400px; margin: 0 auto 2rem; font-family: 'Playfair Display', serif; font-size: clamp(2rem, 3.5vw, 2.5rem); font-weight: 600; color: #1E1E1E; }
        .image-grid-tiles { max-width: 1400px; margin: 0 auto; display: grid; gap: 1rem; grid-template-columns: 1fr; }
        @media (min-width: 768px) {
          .image-grid-tiles[data-count="2"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .image-grid-tiles[data-count="3"] { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .image-grid-tiles[data-count="4"] { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        }
        .image-grid-tile { display: block; text-decoration: none; color: #1E1E1E; border-radius: 8px; overflow: hidden; background: #F5F3F0; }
        .image-grid-tile:focus-visible { outline: 3px solid #6B4E37; outline-offset: 3px; }
        .image-grid-media { position: relative; display: block; aspect-ratio: 4 / 5; }
        .image-grid-caption { display: block; padding: 0.875rem 1rem; font-family: 'Montserrat', sans-serif; font-weight: 600; font-size: 0.9375rem; }
      `}</style>
    </section>
  );
}

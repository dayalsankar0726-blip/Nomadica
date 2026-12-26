"use client";
import { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";
import type { SectionData } from "@/lib/content/sections";
import { youTubeId } from "@/lib/content/links";

/**
 * A row of YouTube videos. Each shows its thumbnail until clicked, then plays in place
 * (privacy-enhanced youtube-nocookie player), so nothing loads from YouTube until then.
 */
export function VideoRow({ title, videos }: SectionData<"video_row">) {
  const [playing, setPlaying] = useState<string | null>(null);
  const items = videos
    .map((v) => ({ id: youTubeId(v.url), title: v.title }))
    .filter((v): v is { id: string; title: string } => !!v.id);
  if (items.length === 0) return null;

  return (
    <section className="video-row" aria-labelledby="video-row-title">
      <h2 id="video-row-title" className="video-row-title">{title}</h2>
      <div className="video-row-list">
        {items.map((v) => (
          <div key={v.id} className="video-row-item">
            <div className="video-row-frame">
              {playing === v.id ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`}
                  title={v.title || "Nomadica video"}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <button type="button" onClick={() => setPlaying(v.id)} aria-label={`Play video${v.title ? `: ${v.title}` : ""}`}>
                  <Image src={`https://img.youtube.com/vi/${v.id}/hqdefault.jpg`} alt="" fill sizes="(max-width: 767px) 80vw, 25vw" style={{ objectFit: "cover" }} />
                  <span className="video-row-play" aria-hidden="true"><Play size={22} fill="#FFFFFF" color="#FFFFFF" /></span>
                </button>
              )}
            </div>
            {v.title && <p className="video-row-caption">{v.title}</p>}
          </div>
        ))}
      </div>
      <style>{`
        .video-row { padding: 4rem 1.5rem; background: #FFFFFF; }
        .video-row-title { max-width: 1400px; margin: 0 auto 2rem; font-family: 'Playfair Display', serif; font-size: clamp(2rem, 3.5vw, 2.5rem); font-weight: 600; color: #1E1E1E; }
        .video-row-list { max-width: 1400px; margin: 0 auto; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(240px, 1fr); gap: 1rem; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 0.5rem; }
        .video-row-item { scroll-snap-align: start; min-width: 0; }
        .video-row-frame { position: relative; aspect-ratio: 16 / 9; border-radius: 8px; overflow: hidden; background: #000; }
        .video-row-frame iframe, .video-row-frame button { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; padding: 0; cursor: pointer; background: none; }
        .video-row-frame button:focus-visible { outline: 3px solid #6B4E37; outline-offset: 3px; }
        .video-row-play { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 56px; height: 56px; border-radius: 50%; background: rgba(107,78,55,0.9); display: flex; align-items: center; justify-content: center; }
        .video-row-caption { margin: 0.75rem 0 0; font-family: 'Montserrat', sans-serif; font-size: 0.9375rem; font-weight: 600; color: #1E1E1E; }
      `}</style>
    </section>
  );
}

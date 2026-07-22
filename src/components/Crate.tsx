"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import styles from "./Crate.module.css";

export type CrateAlbum = {
  id: string;
  title: string;
  artist: string;
  releaseYear: number | null;
  coverUrl: string | null;
  rating: number | null;
};

export function renderStars(rating: number): string {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  const empty = Math.max(5 - full - (half ? 1 : 0), 0);
  return "★".repeat(full) + (half ? "⯨" : "") + "☆".repeat(empty);
}

export function Crate({ albums }: { albums: CrateAlbum[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewCache = useRef<Map<string, string | null>>(new Map());

  function setActive(id: string | null) {
    activeIdRef.current = id;
    setActiveId(id);
  }

  async function handleHoverEnter(album: CrateAlbum) {
    setActive(album.id);

    let previewUrl = previewCache.current.get(album.id);
    if (previewUrl === undefined) {
      try {
        const res = await fetch(
          `/api/preview?artist=${encodeURIComponent(album.artist)}&title=${encodeURIComponent(album.title)}`
        );
        const data = await res.json();
        previewUrl = data.previewUrl ?? null;
      } catch {
        previewUrl = null;
      }
      previewCache.current.set(album.id, previewUrl ?? null);
    }

    const audio = audioRef.current;
    if (audio && previewUrl && activeIdRef.current === album.id) {
      audio.src = previewUrl;
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }
  }

  function handleHoverLeave() {
    setActive(null);
    audioRef.current?.pause();
  }

  return (
    <div className={styles.crate}>
      <audio ref={audioRef} preload="none" />
      {albums.map((album, i) => (
        <Link
          key={album.id}
          href={`/album/${album.id}`}
          className={`${styles.item} ${activeId === album.id ? styles.itemActive : ""}`}
          style={{ zIndex: activeId === album.id ? 100 : i }}
          onMouseEnter={() => handleHoverEnter(album)}
          onMouseLeave={handleHoverLeave}
        >
          <div
            className={styles.cover}
            style={{ backgroundImage: album.coverUrl ? `url(${album.coverUrl})` : undefined }}
          />
          <div className={styles.vinyl} />
          <div className={styles.meta}>
            <p>{album.title}</p>
            <p>
              {album.artist} · {album.releaseYear ?? ""}
            </p>
            {album.rating !== null && <p>{renderStars(album.rating)}</p>}
          </div>
        </Link>
      ))}
    </div>
  );
}

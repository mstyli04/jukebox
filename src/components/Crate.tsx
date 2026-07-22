"use client";

import { useState } from "react";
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

  return (
    <div className={styles.crate}>
      {albums.map((album, i) => (
        <Link
          key={album.id}
          href={`/album/${album.id}`}
          className={`${styles.item} ${activeId === album.id ? styles.itemActive : ""}`}
          style={{ zIndex: activeId === album.id ? 100 : i }}
          onMouseEnter={() => setActiveId(album.id)}
          onMouseLeave={() => setActiveId(null)}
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

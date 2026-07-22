import { db } from "../client";
import { albums } from "../schema";
import { eq } from "drizzle-orm";
import type { SpotifyAlbumSummary } from "@/lib/spotify/search";

export async function upsertAlbum(summary: SpotifyAlbumSummary) {
  const [row] = await db
    .insert(albums)
    .values({
      spotifyId: summary.spotifyId,
      title: summary.title,
      artist: summary.artist,
      artistGenres: summary.artistGenres,
      coverUrl: summary.coverUrl,
      releaseYear: summary.releaseYear,
    })
    .onConflictDoUpdate({
      target: albums.spotifyId,
      set: {
        title: summary.title,
        artist: summary.artist,
        artistGenres: summary.artistGenres,
        coverUrl: summary.coverUrl,
        releaseYear: summary.releaseYear,
      },
    })
    .returning();
  return row;
}

export async function getAlbumBySpotifyId(spotifyId: string) {
  const [row] = await db.select().from(albums).where(eq(albums.spotifyId, spotifyId));
  return row ?? null;
}

export async function getAlbumById(id: string) {
  const [row] = await db.select().from(albums).where(eq(albums.id, id));
  return row ?? null;
}

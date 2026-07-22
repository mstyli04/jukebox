import { db } from "@/db/client";
import { albums } from "@/db/schema";
import { getUserRatings } from "@/db/queries/ratings";
import { upsertAlbum } from "@/db/queries/albums";
import { searchAlbums } from "@/lib/spotify/search";
import { rankCandidates, type RatedAlbum, type CandidateAlbum } from "./score";

const TOP_GENRE_COUNT = 3;
const RECOMMENDATION_COUNT = 12;

export function topGenresFromRatings(userRatings: RatedAlbum[]): string[] {
  const weightByGenre = new Map<string, number>();
  for (const rated of userRatings) {
    for (const genre of rated.genres) {
      weightByGenre.set(genre, (weightByGenre.get(genre) ?? 0) + rated.rating);
    }
  }
  return [...weightByGenre.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_GENRE_COUNT)
    .map(([genre]) => genre);
}

export async function getRecommendationsForUser(userId: string) {
  const userRatingRows = await getUserRatings(userId);

  const userRatings: RatedAlbum[] = userRatingRows.map(({ rating, album }) => ({
    albumId: album.id,
    genres: album.artistGenres,
    rating: Number(rating.rating),
  }));

  if (userRatings.length === 0) {
    return [];
  }

  const topGenres = topGenresFromRatings(userRatings);

  for (const genre of topGenres) {
    const results = await searchAlbums(genre);
    await Promise.all(results.map(upsertAlbum));
  }

  const allAlbums = await db.select().from(albums);
  const candidates: CandidateAlbum[] = allAlbums.map((a) => ({
    albumId: a.id,
    genres: a.artistGenres,
  }));

  const ranked = rankCandidates(candidates, userRatings).slice(0, RECOMMENDATION_COUNT);
  const albumsById = new Map(allAlbums.map((a) => [a.id, a]));

  return ranked
    .map((r) => {
      const album = albumsById.get(r.albumId);
      return album ? { ...album, score: r.score } : null;
    })
    .filter((a): a is (typeof allAlbums)[number] & { score: number } => a !== null);
}

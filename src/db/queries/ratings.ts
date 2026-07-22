import { db } from "../client";
import { ratings, albums } from "../schema";
import { and, eq, avg, sql } from "drizzle-orm";

export async function upsertRating(params: {
  userId: string;
  albumId: string;
  rating: number;
  review?: string | null;
}) {
  const [row] = await db
    .insert(ratings)
    .values({
      userId: params.userId,
      albumId: params.albumId,
      rating: params.rating.toFixed(1),
      review: params.review ?? null,
    })
    .onConflictDoUpdate({
      target: [ratings.userId, ratings.albumId],
      set: {
        rating: params.rating.toFixed(1),
        review: params.review ?? null,
        updatedAt: sql`now()`,
      },
    })
    .returning();
  return row;
}

export async function getUserRatingForAlbum(userId: string, albumId: string) {
  const [row] = await db
    .select()
    .from(ratings)
    .where(and(eq(ratings.userId, userId), eq(ratings.albumId, albumId)));
  return row ?? null;
}

export async function getAlbumAverageRating(albumId: string): Promise<number | null> {
  const [row] = await db
    .select({ avgRating: avg(ratings.rating) })
    .from(ratings)
    .where(eq(ratings.albumId, albumId));
  return row?.avgRating ? Number(row.avgRating) : null;
}

export async function getUserRatings(userId: string) {
  return db
    .select({ rating: ratings, album: albums })
    .from(ratings)
    .innerJoin(albums, eq(ratings.albumId, albums.id))
    .where(eq(ratings.userId, userId));
}

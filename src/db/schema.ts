import {
  pgTable,
  text,
  integer,
  numeric,
  timestamp,
  uuid,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const albums = pgTable("albums", {
  id: uuid("id").primaryKey().defaultRandom(),
  spotifyId: text("spotify_id").notNull().unique(),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  artistGenres: text("artist_genres").array().notNull().default([]),
  coverUrl: text("cover_url"),
  releaseYear: integer("release_year"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ratings = pgTable(
  "ratings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    albumId: uuid("album_id")
      .notNull()
      .references(() => albums.id),
    rating: numeric("rating", { precision: 2, scale: 1 }).notNull(),
    review: text("review"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    userAlbumUnique: uniqueIndex("ratings_user_album_unique").on(
      table.userId,
      table.albumId
    ),
  })
);

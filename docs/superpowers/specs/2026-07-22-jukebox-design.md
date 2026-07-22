# Jukebox — Design Spec

Date: 2026-07-22
Status: Approved

## Summary

Jukebox is an album rating and discovery website — "Letterboxd for music."
Users search/browse albums, rate them (half-star increments) with an
optional short review, build a personal "crate" of everything they've
rated, and get recommendations based on the genres of albums they've rated
highly. It's a real product (not a portfolio demo), with the GitHub repo
public and linked from the portfolio site.

The visual/interaction design is seeded from an existing standalone mockup
("The Crate," at `~/record-shelf.html` — originally
`Desktop/Record Shelf (Standalone).html`): a dark, near-black theme with
muted jewel-tone album covers, a serif display headline, and a hover/drag
interaction where albums in a horizontal crate pull forward and reveal a
vinyl disc, star rating, and metadata on hover.

## Stack

- **Frontend/backend**: Next.js (App Router, TypeScript), deployed on Vercel.
- **Database**: Postgres via Neon (serverless, pairs with Vercel's
  serverless/edge functions).
- **ORM**: Drizzle.
- **Auth**: Clerk (same as Paper Alpha — off-the-shelf account creation and
  session handling).
- **Album data**: Spotify Web API, Client Credentials flow, server-side
  only (no user Spotify login). Used for search, album/artist metadata,
  cover art, and artist genre tags.
  - `preview_url` (30s audio clips) is used opportunistically — Spotify
    frequently returns `null` for it on non-extended apps, so the UI must
    hide the play affordance gracefully rather than treating it as an error.
  - Spotify's `recommendations` / `related-artists` / `audio-features`
    endpoints are restricted for new apps as of Nov 2024 and are **not**
    used. Recommendations are built in-house (see below).
- **Recommendations**: in-house content-based engine using genre/tag
  overlap from Spotify artist genres, weighted by the user's own ratings.
  No dependency on Spotify's locked-down recommendation endpoints.
  Collaborative filtering is an explicit future extension once there's
  enough rating data across users to make it useful (out of scope for v1).

## Scope (v1 — "core loop")

In scope:
- Accounts (Clerk)
- Search/browse albums (Spotify-backed)
- Rate (half-star, 0.5–5.0) + optional short review
- "My Crate" — grid/crate view of everything the user has rated
- Recommendations — genre-overlap based, computed from the user's rated
  albums

Explicitly out of scope for v1 (candidates for v2+):
- Following other users / activity feed
- User-curated lists (e.g. "Best rainy day albums")
- Diary-style logging (multiple listens with dates)
- Collaborative-filtering recommendations

## Data model

- `albums` — cached from Spotify on first lookup/search hit:
  - `spotify_id`, `title`, `artist`, `artist_genres` (text[]), `cover_url`,
    `release_year`
- `ratings`:
  - `user_id` (Clerk user id), `album_id` (FK → albums), `rating`
    (numeric, 0.5–5.0 step 0.5), `review` (text, nullable), `created_at`
- No separate `users` table for v1 — Clerk is the source of truth for
  identity; add a profile table later only if/when extra fields are needed
  beyond what Clerk provides.

## Core flows

1. **Search** — user searches; request hits Spotify search API
   server-side; results are upserted into `albums` (by `spotify_id`) so
   ratings have a stable local row to reference.
2. **Album page** — cover, metadata, community average rating (aggregate
   across all users' `ratings` rows for that album), and the current
   user's own rate/review widget.
3. **Rate/review** — half-star widget (matching the mockup's ★★★★⯨ glyph
   style) plus an optional short text review. Upserts a row in `ratings`.
4. **My Crate** — grid of every album the current user has rated, reusing
   the mockup's hover-pull-forward crate interaction as the primary
   browsing surface for a personal collection. Supports sort/filter by
   rating, date rated, and genre.
5. **Recommendations** — "Because you rated X highly" style groupings.
   Scored by genre overlap between the user's highly-rated albums and
   candidate albums (drawn from the already-cached `albums` pool, topped
   up with fresh Spotify searches on the user's top genres), excluding
   albums the user has already rated.

## Visual design

Carried over from the mockup:
- Dark, near-black background; muted jewel-tone album cover art as the
  dominant color source (rather than a bright branded palette).
- Serif display headline for the wordmark/section titles ("The Crate" →
  restyled copy for "Jukebox"), clean sans-serif for body/metadata text.
- The crate itself: a horizontal row of angled album covers that pull
  forward, reveal a spinning vinyl disc, and show title/artist/year/rating
  on hover — reused for "My Crate."
- Supporting pages (search, album detail) use calmer, simpler layouts —
  cards and clean typography with the same star-rating glyph style — not
  every page needs the full crate spectacle.

## Error handling

- Spotify token refresh and rate-limit backoff handled server-side,
  transparent to the user.
- Missing `preview_url` hides the play affordance; does not surface as an
  error.
- Spotify search/API failures show a plain "couldn't reach the catalog,
  try again" state rather than crashing the page.

## Testing

- Vitest unit tests for the recommendation-scoring logic (pure functions;
  correctness matters here since it's the core value prop).
- No heavy e2e suite for v1. A manual pass through signup → search → rate
  → recommendations before each deploy is sufficient at this stage.

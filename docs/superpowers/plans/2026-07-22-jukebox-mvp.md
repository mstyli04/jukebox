# Jukebox MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the v1 "core loop" of Jukebox — an album rating and discovery site — from an empty git repo to a deployable Next.js app with accounts, Spotify-backed search, half-star ratings/reviews, a "My Crate" browsing view, and genre-overlap recommendations.

**Architecture:** Next.js App Router (TypeScript) talking to a Neon Postgres database through Drizzle ORM, with Clerk handling accounts and Spotify's Web API (Client Credentials flow) as the source of album metadata. A small in-house scoring module ranks un-rated albums by genre overlap with the user's highly-rated albums; no external recommendation API is used.

**Tech Stack:** Next.js, TypeScript, Drizzle ORM, `@neondatabase/serverless`, Clerk (`@clerk/nextjs`), Spotify Web API, Vitest.

## Global Constraints

- Framework: Next.js (App Router, TypeScript), deployed on Vercel.
- Database: Postgres via Neon. ORM: Drizzle.
- Auth: Clerk.
- Album data: Spotify Web API, Client Credentials flow, server-side only. Do **not** call Spotify's `recommendations`, `related-artists`, or `audio-features` endpoints (restricted for new apps).
- `preview_url` from Spotify is frequently `null` — UI must hide the play affordance gracefully rather than treating it as an error.
- Recommendations: in-house content-based (genre overlap) engine only for v1. No collaborative filtering.
- Ratings: half-star increments, range 0.5–5.0.
- v1 scope excludes: following/social feed, user-curated lists, diary-style multi-listen logging.
- Testing: Vitest unit tests required for the recommendation-scoring logic and other pure functions. No e2e suite required for v1.
- Env vars used throughout: `DATABASE_URL`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`.

---

### Task 1: Scaffold the Next.js project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next-env.d.ts`
- Create: `next.config.ts`
- Create: `vitest.config.ts`
- Create: `src/app/layout.tsx`
- Create: `src/app/page.tsx`
- Create: `src/app/globals.css`
- Create: `.gitignore`

**Interfaces:**
- Produces: a runnable Next.js app (`npm run dev`, `npm run build`), a working Vitest setup (`npm test`), and the `@/*` → `./src/*` path alias used by every later task.

- [ ] **Step 1: Initialize package.json**

Run: `cd ~/jukebox && npm init -y`
Expected: `package.json` created with default fields.

- [ ] **Step 2: Install runtime dependencies**

Run: `cd ~/jukebox && npm install next react react-dom @clerk/nextjs drizzle-orm @neondatabase/serverless`
Expected: install completes, `dependencies` populated in `package.json`.

- [ ] **Step 3: Install dev dependencies**

Run: `cd ~/jukebox && npm install -D typescript @types/node @types/react @types/react-dom drizzle-kit vitest @vitejs/plugin-react`
Expected: install completes, `devDependencies` populated in `package.json`.

- [ ] **Step 4: Add scripts to package.json**

Edit `package.json` so the `"scripts"` field reads exactly:

```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "next lint",
  "test": "vitest run"
}
```

- [ ] **Step 5: Write tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 6: Write next-env.d.ts**

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

- [ ] **Step 7: Write next.config.ts**

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
```

- [ ] **Step 8: Write vitest.config.ts**

```ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
```

- [ ] **Step 9: Write minimal app shell**

`src/app/layout.tsx`:
```tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

`src/app/page.tsx`:
```tsx
export default function HomePage() {
  return <main>Jukebox</main>;
}
```

`src/app/globals.css`:
```css
* {
  box-sizing: border-box;
}

body {
  margin: 0;
}
```

- [ ] **Step 10: Write .gitignore**

```
node_modules/
.next/
.env.local
.env
```

- [ ] **Step 11: Verify the app builds**

Run: `cd ~/jukebox && npm run build`
Expected: build succeeds, ending with a route summary (no TypeScript or compile errors).

- [ ] **Step 12: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Scaffold Next.js app"
```

---

### Task 2: Database schema, client, and migration (Neon + Drizzle)

**Files:**
- Create: `src/db/schema.ts`
- Create: `src/db/client.ts`
- Create: `drizzle.config.ts`
- Create: `.env.example`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `albums` and `ratings` Drizzle table objects (`src/db/schema.ts`), and a `db` client (`src/db/client.ts`) that every later DB-touching task imports.

- [ ] **Step 1: Write the schema**

`src/db/schema.ts`:
```ts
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
```

- [ ] **Step 2: Write the DB client**

`src/db/client.ts`:
```ts
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

const sql = neon(process.env.DATABASE_URL!);
export const db = drizzle(sql, { schema });
```

- [ ] **Step 3: Write drizzle.config.ts**

```ts
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

- [ ] **Step 4: Write .env.example**

```
DATABASE_URL=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
SPOTIFY_CLIENT_ID=
SPOTIFY_CLIENT_SECRET=
```

- [ ] **Step 5: Create a Neon project and a local env file**

Create a free Neon Postgres project at https://neon.tech (or reuse an existing one), copy its connection string, then:

Run: `cd ~/jukebox && cp .env.example .env.local`

Edit `.env.local` and set `DATABASE_URL` to the Neon connection string (leave the other keys blank for now — they're filled in Tasks 3 and 4).

- [ ] **Step 6: Generate and run the migration**

Run: `cd ~/jukebox && npx drizzle-kit generate`
Expected: a new SQL file appears under `./drizzle` creating `albums` and `ratings`.

Run: `cd ~/jukebox && npx drizzle-kit migrate`
Expected: command reports the migration applied with no errors.

- [ ] **Step 7: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add Drizzle schema and Neon client"
```

---

### Task 3: Clerk authentication

**Files:**
- Modify: `src/app/layout.tsx`
- Create: `src/middleware.ts`
- Create: `src/app/sign-in/[[...sign-in]]/page.tsx`
- Create: `src/app/sign-up/[[...sign-up]]/page.tsx`

**Interfaces:**
- Consumes: nothing from earlier tasks (only the app shell from Task 1, which this task overwrites).
- Produces: `auth()` usable from any server component/route handler (via `@clerk/nextjs/server`), `/crate` and `/recommendations` protected by middleware, working `/sign-in` and `/sign-up` pages.

- [ ] **Step 1: Create a Clerk application and set env vars**

Create a free Clerk application at https://clerk.com, copy its publishable and secret keys, then edit `.env.local` and set `CLERK_SECRET_KEY` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`.

- [ ] **Step 2: Write the middleware**

`src/middleware.ts`:
```ts
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isProtectedRoute = createRouteMatcher(["/crate(.*)", "/recommendations(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)", "/(api|trpc)(.*)"],
};
```

- [ ] **Step 3: Wrap the app in ClerkProvider**

`src/app/layout.tsx`:
```tsx
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
```

- [ ] **Step 4: Add sign-in and sign-up pages**

`src/app/sign-in/[[...sign-in]]/page.tsx`:
```tsx
import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <main className="auth-page">
      <SignIn />
    </main>
  );
}
```

`src/app/sign-up/[[...sign-up]]/page.tsx`:
```tsx
import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <main className="auth-page">
      <SignUp />
    </main>
  );
}
```

- [ ] **Step 5: Verify manually**

Run: `cd ~/jukebox && npm run dev`
Visit `http://localhost:3000/sign-up`, create a test account, confirm it redirects successfully and `http://localhost:3000/crate` no longer 404s at the middleware level (it will 404/error on the missing page until Task 9 — that's expected; the point is Clerk doesn't block the app from loading).
Stop the dev server (Ctrl-C) when done.

- [ ] **Step 6: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add Clerk authentication"
```

---

### Task 4: Spotify token client

**Files:**
- Create: `src/lib/spotify/client.ts`
- Test: `tests/spotify/client.test.ts`

**Interfaces:**
- Consumes: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` env vars.
- Produces: `getSpotifyToken(fetchImpl?: typeof fetch): Promise<string>`, `fetchSpotifyWithBackoff(url, init, fetchImpl?): Promise<Response>`, and `__resetSpotifyTokenCacheForTests(): void`, used by Task 5's `searchAlbums` (both the token call and the search/artist calls route through the backoff wrapper so 429s are retried consistently).

- [ ] **Step 1: Write the failing test**

`tests/spotify/client.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { getSpotifyToken, __resetSpotifyTokenCacheForTests } from "@/lib/spotify/client";

beforeEach(() => {
  __resetSpotifyTokenCacheForTests();
  process.env.SPOTIFY_CLIENT_ID = "test-id";
  process.env.SPOTIFY_CLIENT_SECRET = "test-secret";
});

describe("getSpotifyToken", () => {
  it("fetches and caches a token", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ access_token: "abc123", expires_in: 3600 }),
    });

    const token = await getSpotifyToken(fetchMock as unknown as typeof fetch);
    expect(token).toBe("abc123");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const token2 = await getSpotifyToken(fetchMock as unknown as typeof fetch);
    expect(token2).toBe("abc123");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws when Spotify returns a non-retryable error", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    await expect(
      getSpotifyToken(fetchMock as unknown as typeof fetch)
    ).rejects.toThrow("Spotify token request failed: 401");
  });

  it("retries once on a 429 (respecting Retry-After) and then succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: { get: () => "0" },
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: "retried-token", expires_in: 3600 }),
      });

    const token = await getSpotifyToken(fetchMock as unknown as typeof fetch);
    expect(token).toBe("retried-token");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd ~/jukebox && npx vitest run tests/spotify/client.test.ts`
Expected: FAIL — `Cannot find module '@/lib/spotify/client'`.

- [ ] **Step 3: Write the implementation**

`src/lib/spotify/client.ts`:
```ts
let cachedToken: { token: string; expiresAt: number } | null = null;

const MAX_ATTEMPTS = 3;

export async function fetchSpotifyWithBackoff(
  url: string | URL,
  init: RequestInit,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  let lastResponse: Response | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const res = await fetchImpl(url, init);
    if (res.status !== 429) {
      return res;
    }
    lastResponse = res;
    if (attempt === MAX_ATTEMPTS) {
      break;
    }
    const retryAfterHeader = res.headers?.get?.("Retry-After");
    const retryAfterSeconds = retryAfterHeader ? parseInt(retryAfterHeader, 10) : attempt;
    await new Promise((resolve) => setTimeout(resolve, retryAfterSeconds * 1000));
  }

  return lastResponse!;
}

export async function getSpotifyToken(
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now) {
    return cachedToken.token;
  }

  const res = await fetchSpotifyWithBackoff(
    "https://accounts.spotify.com/api/token",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization:
          "Basic " +
          Buffer.from(
            `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
          ).toString("base64"),
      },
      body: "grant_type=client_credentials",
    },
    fetchImpl
  );

  if (!res.ok) {
    throw new Error(`Spotify token request failed: ${res.status}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    token: data.access_token,
    expiresAt: now + (data.expires_in - 60) * 1000,
  };
  return cachedToken.token;
}

export function __resetSpotifyTokenCacheForTests() {
  cachedToken = null;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd ~/jukebox && npx vitest run tests/spotify/client.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Register a Spotify app and set env vars**

Create an app at https://developer.spotify.com/dashboard (Client Credentials flow), copy the client ID/secret, then edit `.env.local` and set `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`.

- [ ] **Step 6: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add Spotify token client"
```

---

### Task 5: Spotify search client

**Files:**
- Create: `src/lib/spotify/search.ts`
- Test: `tests/spotify/search.test.ts`

**Interfaces:**
- Consumes: `getSpotifyToken`, `fetchSpotifyWithBackoff` from `src/lib/spotify/client.ts` (Task 4).
- Produces: `SpotifyAlbumSummary` type and `searchAlbums(query: string): Promise<SpotifyAlbumSummary[]>`, used by Task 6's `upsertAlbum` call sites and Task 11's recommendation engine.

- [ ] **Step 1: Write the failing test**

`tests/spotify/search.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/spotify/client", () => ({
  getSpotifyToken: vi.fn().mockResolvedValue("test-token"),
}));

import { searchAlbums } from "@/lib/spotify/search";

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("searchAlbums", () => {
  it("maps Spotify search results into SpotifyAlbumSummary objects", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          albums: {
            items: [
              {
                id: "album1",
                name: "Midnight Static",
                artists: [{ id: "artist1", name: "Halide Moon" }],
                images: [{ url: "https://example.com/cover.jpg" }],
                release_date: "1998-05-01",
              },
            ],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          artists: [{ id: "artist1", genres: ["dream pop", "shoegaze"] }],
        }),
      });

    vi.stubGlobal("fetch", fetchMock);

    const results = await searchAlbums("halide moon");

    expect(results).toEqual([
      {
        spotifyId: "album1",
        title: "Midnight Static",
        artist: "Halide Moon",
        artistGenres: ["dream pop", "shoegaze"],
        coverUrl: "https://example.com/cover.jpg",
        releaseYear: 1998,
      },
    ]);
  });

  it("throws when the search request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    await expect(searchAlbums("halide moon")).rejects.toThrow(
      "Spotify search failed: 500"
    );
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd ~/jukebox && npx vitest run tests/spotify/search.test.ts`
Expected: FAIL — `Cannot find module '@/lib/spotify/search'`.

- [ ] **Step 3: Write the implementation**

`src/lib/spotify/search.ts`:
```ts
import { getSpotifyToken, fetchSpotifyWithBackoff } from "./client";

export type SpotifyAlbumSummary = {
  spotifyId: string;
  title: string;
  artist: string;
  artistGenres: string[];
  coverUrl: string | null;
  releaseYear: number | null;
};

type SpotifySearchItem = {
  id: string;
  name: string;
  artists: Array<{ id: string; name: string }>;
  images?: Array<{ url: string }>;
  release_date?: string;
};

export async function searchAlbums(query: string): Promise<SpotifyAlbumSummary[]> {
  const token = await getSpotifyToken();
  const url = new URL("https://api.spotify.com/v1/search");
  url.searchParams.set("q", query);
  url.searchParams.set("type", "album");
  url.searchParams.set("limit", "20");

  const res = await fetchSpotifyWithBackoff(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`Spotify search failed: ${res.status}`);
  }

  const data = await res.json();
  const items: SpotifySearchItem[] = data.albums?.items ?? [];

  const artistGenresByArtistId = await fetchArtistGenres(
    items.map((item) => item.artists[0]?.id).filter((id): id is string => Boolean(id)),
    token
  );

  return items.map((item) => ({
    spotifyId: item.id,
    title: item.name,
    artist: item.artists.map((a) => a.name).join(", "),
    artistGenres: artistGenresByArtistId[item.artists[0]?.id] ?? [],
    coverUrl: item.images?.[0]?.url ?? null,
    releaseYear: item.release_date
      ? parseInt(item.release_date.slice(0, 4), 10)
      : null,
  }));
}

async function fetchArtistGenres(
  artistIds: string[],
  token: string
): Promise<Record<string, string[]>> {
  const uniqueIds = [...new Set(artistIds)];
  if (uniqueIds.length === 0) return {};

  const result: Record<string, string[]> = {};
  for (let i = 0; i < uniqueIds.length; i += 50) {
    const batch = uniqueIds.slice(i, i + 50);
    const url = new URL("https://api.spotify.com/v1/artists");
    url.searchParams.set("ids", batch.join(","));
    const res = await fetchSpotifyWithBackoff(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) continue;
    const data = await res.json();
    for (const artist of data.artists ?? []) {
      if (artist) result[artist.id] = artist.genres ?? [];
    }
  }
  return result;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd ~/jukebox && npx vitest run tests/spotify/search.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add Spotify search client"
```

---

### Task 6: Album queries and search API route

**Files:**
- Create: `src/db/queries/albums.ts`
- Create: `src/app/api/spotify/search/route.ts`

**Interfaces:**
- Consumes: `db`, `albums` (Task 2); `SpotifyAlbumSummary`, `searchAlbums` (Task 5).
- Produces: `upsertAlbum(summary: SpotifyAlbumSummary)`, `getAlbumBySpotifyId(spotifyId: string)`, `getAlbumById(id: string)` from `src/db/queries/albums.ts`, used by Tasks 8 and 11. `GET /api/spotify/search?q=...` route, used by Task 12's `SearchBar`.

- [ ] **Step 1: Write the album queries**

`src/db/queries/albums.ts`:
```ts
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
```

- [ ] **Step 2: Write the search API route**

`src/app/api/spotify/search/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { searchAlbums } from "@/lib/spotify/search";
import { upsertAlbum } from "@/db/queries/albums";

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q");
  if (!query || query.trim().length === 0) {
    return NextResponse.json(
      { error: "Missing query parameter 'q'" },
      { status: 400 }
    );
  }

  try {
    const results = await searchAlbums(query);
    const upserted = await Promise.all(results.map(upsertAlbum));
    return NextResponse.json({ albums: upserted });
  } catch (err) {
    console.error("Spotify search failed:", err);
    return NextResponse.json(
      { error: "Couldn't reach the catalog, try again." },
      { status: 502 }
    );
  }
}
```

- [ ] **Step 3: Verify manually**

Run: `cd ~/jukebox && npm run dev`
Visit `http://localhost:3000/api/spotify/search?q=halide%20moon` in a browser.
Expected: JSON response with an `albums` array (empty is fine if no real artist matches — the point is a 200 response, not an error).
Confirm rows appear in the `albums` table (e.g. via `npx drizzle-kit studio` or a `SELECT * FROM albums;` against the Neon connection string).
Stop the dev server when done.

- [ ] **Step 4: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add album queries and Spotify search API route"
```

---

### Task 7: Rating stars component and ratings API

**Files:**
- Create: `src/components/RatingStars.tsx`
- Create: `src/db/queries/ratings.ts`
- Create: `src/app/api/ratings/route.ts`
- Test: `tests/components/rating-stars.test.ts`

**Interfaces:**
- Consumes: `db`, `albums`, `ratings` (Task 2).
- Produces: `starFillFraction(displayRating: number, starIndex: number): number` and `<RatingStars initialRating? onChange>` from `src/components/RatingStars.tsx`; `upsertRating`, `getUserRatingForAlbum`, `getAlbumAverageRating`, `getUserRatings` from `src/db/queries/ratings.ts`; `POST /api/ratings` route. All used by Task 8 (`RatingWidget`, album page) and Task 9 (`getUserRatings` for the crate page).

- [ ] **Step 1: Write the failing test for the pure star-fill helper**

`tests/components/rating-stars.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { starFillFraction } from "@/components/RatingStars";

describe("starFillFraction", () => {
  it("returns 0 for stars above the rating", () => {
    expect(starFillFraction(2.5, 3)).toBe(0);
  });

  it("returns 1 for stars fully below the rating", () => {
    expect(starFillFraction(4, 1)).toBe(1);
  });

  it("returns 0.5 for a half-filled star", () => {
    expect(starFillFraction(2.5, 2)).toBe(0.5);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd ~/jukebox && npx vitest run tests/components/rating-stars.test.ts`
Expected: FAIL — `Cannot find module '@/components/RatingStars'`.

- [ ] **Step 3: Write the RatingStars component**

`src/components/RatingStars.tsx`:
```tsx
"use client";

import { useState } from "react";

const STAR_COUNT = 5;

export function starFillFraction(displayRating: number, starIndex: number): number {
  return Math.min(Math.max(displayRating - starIndex, 0), 1);
}

export function RatingStars({
  initialRating = 0,
  onChange,
}: {
  initialRating?: number;
  onChange: (rating: number) => void;
}) {
  const [rating, setRating] = useState(initialRating);
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const displayRating = hoverRating ?? rating;

  function handleClick(starIndex: number, half: "left" | "right") {
    const value = half === "left" ? starIndex + 0.5 : starIndex + 1;
    setRating(value);
    onChange(value);
  }

  return (
    <div className="rating-stars" onMouseLeave={() => setHoverRating(null)}>
      {Array.from({ length: STAR_COUNT }, (_, i) => i).map((starIndex) => (
        <span key={starIndex} className="rating-stars__star">
          <span
            className="rating-stars__half rating-stars__half--left"
            onMouseEnter={() => setHoverRating(starIndex + 0.5)}
            onClick={() => handleClick(starIndex, "left")}
          />
          <span
            className="rating-stars__half rating-stars__half--right"
            onMouseEnter={() => setHoverRating(starIndex + 1)}
            onClick={() => handleClick(starIndex, "right")}
          />
          <span
            className="rating-stars__fill"
            style={{ width: `${starFillFraction(displayRating, starIndex) * 100}%` }}
          />
        </span>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd ~/jukebox && npx vitest run tests/components/rating-stars.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Write the ratings queries**

`src/db/queries/ratings.ts`:
```ts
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
```

- [ ] **Step 6: Write the ratings API route**

`src/app/api/ratings/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { upsertRating } from "@/db/queries/ratings";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = await req.json();
  const { albumId, rating, review } = body as {
    albumId?: string;
    rating?: number;
    review?: string;
  };

  if (!albumId || typeof rating !== "number" || rating < 0.5 || rating > 5) {
    return NextResponse.json({ error: "Invalid albumId or rating" }, { status: 400 });
  }

  const row = await upsertRating({ userId, albumId, rating, review });
  return NextResponse.json({ rating: row });
}
```

- [ ] **Step 7: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add rating stars component and ratings API"
```

---

### Task 8: Album detail page and rating widget

**Files:**
- Create: `src/components/RatingWidget.tsx`
- Create: `src/app/album/[id]/page.tsx`

**Interfaces:**
- Consumes: `RatingStars` (Task 7); `getAlbumById` (Task 6); `getAlbumAverageRating`, `getUserRatingForAlbum` (Task 7); `POST /api/ratings` (Task 7).
- Produces: `<RatingWidget albumId initialRating initialReview>`, the `/album/[id]` page — linked to by Task 9's `Crate` and Task 12's `SearchBar`.

- [ ] **Step 1: Write the rating widget**

`src/components/RatingWidget.tsx`:
```tsx
"use client";

import { useState } from "react";
import { RatingStars } from "./RatingStars";

export function RatingWidget({
  albumId,
  initialRating,
  initialReview,
}: {
  albumId: string;
  initialRating: number;
  initialReview: string;
}) {
  const [review, setReview] = useState(initialReview);
  const [rating, setRating] = useState(initialRating);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function handleSubmit() {
    setStatus("saving");
    try {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ albumId, rating, review }),
      });
      if (!res.ok) throw new Error("Save failed");
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="rating-widget">
      <RatingStars initialRating={rating} onChange={setRating} />
      <textarea
        className="rating-widget__review"
        value={review}
        onChange={(e) => setReview(e.target.value)}
        placeholder="Optional short review"
        maxLength={500}
      />
      <button
        className="rating-widget__submit"
        onClick={handleSubmit}
        disabled={status === "saving"}
      >
        {status === "saving" ? "Saving..." : "Save rating"}
      </button>
      {status === "error" && <p className="rating-widget__error">Couldn't save, try again.</p>}
      {status === "saved" && <p className="rating-widget__saved">Saved.</p>}
    </div>
  );
}
```

- [ ] **Step 2: Write the album page**

`src/app/album/[id]/page.tsx`:
```tsx
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getAlbumById } from "@/db/queries/albums";
import { getAlbumAverageRating, getUserRatingForAlbum } from "@/db/queries/ratings";
import { RatingWidget } from "@/components/RatingWidget";

export default async function AlbumPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const album = await getAlbumById(id);
  if (!album) notFound();

  const avgRating = await getAlbumAverageRating(id);
  const { userId } = await auth();
  const userRating = userId ? await getUserRatingForAlbum(userId, id) : null;

  return (
    <main className="album-page">
      {album.coverUrl && (
        <img src={album.coverUrl} alt={album.title} className="album-page__cover" />
      )}
      <h1 className="album-page__title">{album.title}</h1>
      <p className="album-page__artist">
        {album.artist} · {album.releaseYear ?? "Unknown year"}
      </p>
      <p className="album-page__avg-rating">
        {avgRating !== null
          ? `Community average: ${avgRating.toFixed(1)}`
          : "Not yet rated"}
      </p>
      {userId ? (
        <RatingWidget
          albumId={album.id}
          initialRating={userRating ? Number(userRating.rating) : 0}
          initialReview={userRating?.review ?? ""}
        />
      ) : (
        <p className="album-page__signin-prompt">Sign in to rate this album.</p>
      )}
    </main>
  );
}
```

- [ ] **Step 3: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add album detail page and rating widget"
```

---

### Task 9: Crate component and My Crate page

**Files:**
- Create: `src/components/Crate.tsx`
- Create: `src/components/Crate.module.css`
- Create: `src/app/crate/page.tsx`
- Test: `tests/components/crate.test.ts`

**Interfaces:**
- Consumes: `getUserRatings` (Task 7).
- Produces: `CrateAlbum` type, `renderStars(rating: number): string`, `<Crate albums>` from `src/components/Crate.tsx` — reused by Task 11's recommendations page.

- [ ] **Step 1: Write the failing test for the pure star-rendering helper**

`tests/components/crate.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { renderStars } from "@/components/Crate";

describe("renderStars", () => {
  it("renders a full 5-star rating", () => {
    expect(renderStars(5)).toBe("★★★★★");
  });

  it("renders a half-star rating", () => {
    expect(renderStars(4.5)).toBe("★★★★⯨");
  });

  it("renders a rating with empty stars", () => {
    expect(renderStars(3)).toBe("★★★☆☆");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd ~/jukebox && npx vitest run tests/components/crate.test.ts`
Expected: FAIL — `Cannot find module '@/components/Crate'`.

- [ ] **Step 3: Write the Crate CSS module**

`src/components/Crate.module.css`:
```css
.crate {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  padding: 60px 40px;
}

.item {
  position: relative;
  width: 90px;
  height: 180px;
  flex-shrink: 0;
  cursor: pointer;
  transition: transform 0.35s ease, width 0.35s ease;
  transform-origin: bottom center;
  display: block;
}

.item:nth-child(odd) {
  transform: rotate(-1.5deg);
}

.item:nth-child(even) {
  transform: rotate(1.5deg);
}

.itemActive {
  transform: translateY(-40px) rotate(0deg) scale(1.15) !important;
  width: 220px;
}

.cover {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  background-color: #2b2621;
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.5);
}

.vinyl {
  position: absolute;
  top: 10%;
  left: 100%;
  width: 0;
  height: 80%;
  border-radius: 50%;
  background: radial-gradient(circle, #c99a52 0 8%, #161311 9% 100%);
  opacity: 0;
  transition: width 0.35s ease, opacity 0.35s ease;
}

.itemActive .vinyl {
  width: 140%;
  opacity: 1;
}

.meta {
  position: absolute;
  bottom: -70px;
  left: 0;
  right: 0;
  opacity: 0;
  transition: opacity 0.25s ease;
  color: #f2ece1;
  font-size: 13px;
}

.itemActive .meta {
  opacity: 1;
}
```

- [ ] **Step 4: Write the Crate component**

`src/components/Crate.tsx`:
```tsx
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
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `cd ~/jukebox && npx vitest run tests/components/crate.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 6: Write the My Crate page**

`src/app/crate/page.tsx`:
```tsx
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getUserRatings } from "@/db/queries/ratings";
import { Crate, type CrateAlbum } from "@/components/Crate";

export default async function CratePage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const rows = await getUserRatings(userId);
  const albums: CrateAlbum[] = rows.map(({ rating, album }) => ({
    id: album.id,
    title: album.title,
    artist: album.artist,
    releaseYear: album.releaseYear,
    coverUrl: album.coverUrl,
    rating: Number(rating.rating),
  }));

  return (
    <main className="crate-page">
      <h1>My Crate</h1>
      {albums.length === 0 ? (
        <p>You haven&apos;t rated any albums yet. Search for one to get started.</p>
      ) : (
        <Crate albums={albums} />
      )}
    </main>
  );
}
```

- [ ] **Step 7: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add Crate component and My Crate page"
```

---

### Task 10: Recommendation scoring engine

**Files:**
- Create: `src/lib/recommend/score.ts`
- Test: `tests/recommend/score.test.ts`

**Interfaces:**
- Consumes: nothing (pure functions).
- Produces: `RatedAlbum`, `CandidateAlbum` types, `genreOverlapScore`, `scoreCandidate`, `rankCandidates(candidates, userRatings): Array<{ albumId: string; score: number }>`, used by Task 11's `getRecommendationsForUser`.

- [ ] **Step 1: Write the failing tests**

`tests/recommend/score.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { genreOverlapScore, scoreCandidate, rankCandidates } from "@/lib/recommend/score";

describe("genreOverlapScore", () => {
  it("returns 0 when there is no overlap", () => {
    expect(genreOverlapScore(["dream pop"], ["techno"])).toBe(0);
  });

  it("returns 1 when genre lists are identical", () => {
    expect(genreOverlapScore(["dream pop", "shoegaze"], ["dream pop", "shoegaze"])).toBe(1);
  });

  it("returns a partial score for partial overlap", () => {
    expect(genreOverlapScore(["dream pop", "shoegaze"], ["dream pop", "techno"])).toBeCloseTo(1 / 3);
  });

  it("returns 0 when either genre list is empty", () => {
    expect(genreOverlapScore([], ["dream pop"])).toBe(0);
    expect(genreOverlapScore(["dream pop"], [])).toBe(0);
  });
});

describe("scoreCandidate", () => {
  it("weights genre overlap by the user's rating", () => {
    const candidate = { albumId: "c1", genres: ["dream pop"] };
    const userRatings = [
      { albumId: "r1", genres: ["dream pop"], rating: 5 },
      { albumId: "r2", genres: ["techno"], rating: 5 },
    ];
    expect(scoreCandidate(candidate, userRatings)).toBe(1);
  });

  it("gives a lower-rated match a smaller contribution", () => {
    const candidate = { albumId: "c1", genres: ["dream pop"] };
    const userRatings = [{ albumId: "r1", genres: ["dream pop"], rating: 2.5 }];
    expect(scoreCandidate(candidate, userRatings)).toBe(0.5);
  });
});

describe("rankCandidates", () => {
  it("excludes albums the user has already rated", () => {
    const userRatings = [{ albumId: "already-rated", genres: ["dream pop"], rating: 5 }];
    const candidates = [
      { albumId: "already-rated", genres: ["dream pop"] },
      { albumId: "new-album", genres: ["dream pop"] },
    ];
    const ranked = rankCandidates(candidates, userRatings);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].albumId).toBe("new-album");
  });

  it("sorts candidates by descending score", () => {
    const userRatings = [{ albumId: "r1", genres: ["dream pop", "shoegaze"], rating: 5 }];
    const candidates = [
      { albumId: "low", genres: ["techno"] },
      { albumId: "high", genres: ["dream pop", "shoegaze"] },
    ];
    const ranked = rankCandidates(candidates, userRatings);
    expect(ranked.map((r) => r.albumId)).toEqual(["high", "low"]);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd ~/jukebox && npx vitest run tests/recommend/score.test.ts`
Expected: FAIL — `Cannot find module '@/lib/recommend/score'`.

- [ ] **Step 3: Write the implementation**

`src/lib/recommend/score.ts`:
```ts
export type RatedAlbum = {
  albumId: string;
  genres: string[];
  rating: number;
};

export type CandidateAlbum = {
  albumId: string;
  genres: string[];
};

export function genreOverlapScore(candidateGenres: string[], ratedGenres: string[]): number {
  if (candidateGenres.length === 0 || ratedGenres.length === 0) return 0;
  const ratedSet = new Set(ratedGenres);
  const overlap = candidateGenres.filter((g) => ratedSet.has(g)).length;
  const union = new Set([...candidateGenres, ...ratedGenres]).size;
  return overlap / union;
}

export function scoreCandidate(candidate: CandidateAlbum, userRatings: RatedAlbum[]): number {
  let total = 0;
  for (const rated of userRatings) {
    const overlap = genreOverlapScore(candidate.genres, rated.genres);
    const weight = rated.rating / 5;
    total += overlap * weight;
  }
  return total;
}

export function rankCandidates(
  candidates: CandidateAlbum[],
  userRatings: RatedAlbum[]
): Array<{ albumId: string; score: number }> {
  const ratedIds = new Set(userRatings.map((r) => r.albumId));
  return candidates
    .filter((c) => !ratedIds.has(c.albumId))
    .map((c) => ({ albumId: c.albumId, score: scoreCandidate(c, userRatings) }))
    .sort((a, b) => b.score - a.score);
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd ~/jukebox && npx vitest run tests/recommend/score.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add recommendation scoring engine"
```

---

### Task 11: Recommendation orchestration and recommendations page

**Files:**
- Create: `src/lib/recommend/engine.ts`
- Create: `src/app/recommendations/page.tsx`
- Test: `tests/recommend/engine.test.ts`

**Interfaces:**
- Consumes: `db`, `albums` (Task 2); `getUserRatings` (Task 7); `upsertAlbum` (Task 6); `searchAlbums` (Task 5); `rankCandidates`, `RatedAlbum`, `CandidateAlbum` (Task 10); `Crate`, `CrateAlbum` (Task 9).
- Produces: `topGenresFromRatings(userRatings: RatedAlbum[]): string[]` and `getRecommendationsForUser(userId: string)`, and the `/recommendations` page.

- [ ] **Step 1: Write the failing test for the pure genre-ranking helper**

`tests/recommend/engine.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { topGenresFromRatings } from "@/lib/recommend/engine";

describe("topGenresFromRatings", () => {
  it("ranks genres by total rating weight, not just frequency", () => {
    const userRatings = [
      { albumId: "a", genres: ["dream pop"], rating: 5 },
      { albumId: "b", genres: ["techno"], rating: 1 },
      { albumId: "c", genres: ["techno"], rating: 1 },
    ];
    expect(topGenresFromRatings(userRatings)).toEqual(["dream pop", "techno"]);
  });

  it("limits to the top 3 genres", () => {
    const userRatings = [
      { albumId: "a", genres: ["g1"], rating: 5 },
      { albumId: "b", genres: ["g2"], rating: 4 },
      { albumId: "c", genres: ["g3"], rating: 3 },
      { albumId: "d", genres: ["g4"], rating: 2 },
    ];
    expect(topGenresFromRatings(userRatings)).toHaveLength(3);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd ~/jukebox && npx vitest run tests/recommend/engine.test.ts`
Expected: FAIL — `Cannot find module '@/lib/recommend/engine'`.

- [ ] **Step 3: Write the engine**

`src/lib/recommend/engine.ts`:
```ts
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
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd ~/jukebox && npx vitest run tests/recommend/engine.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Write the recommendations page**

`src/app/recommendations/page.tsx`:
```tsx
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getRecommendationsForUser } from "@/lib/recommend/engine";
import { Crate, type CrateAlbum } from "@/components/Crate";

export default async function RecommendationsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const recommended = await getRecommendationsForUser(userId);
  const albums: CrateAlbum[] = recommended.map((a) => ({
    id: a.id,
    title: a.title,
    artist: a.artist,
    releaseYear: a.releaseYear,
    coverUrl: a.coverUrl,
    rating: null,
  }));

  return (
    <main className="recommendations-page">
      <h1>Recommended for you</h1>
      {albums.length === 0 ? (
        <p>Rate a few albums first, and we&apos;ll start recommending things you might like.</p>
      ) : (
        <Crate albums={albums} />
      )}
    </main>
  );
}
```

- [ ] **Step 6: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add recommendation engine and recommendations page"
```

---

### Task 12: Search page, homepage, header nav, and global styles

**Files:**
- Create: `src/components/SearchBar.tsx`
- Create: `src/app/search/page.tsx`
- Modify: `src/app/page.tsx`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `GET /api/spotify/search` (Task 6); Clerk's `SignedIn`, `SignedOut`, `SignInButton`, `UserButton` components.
- Produces: the search page users reach from the header nav, and the final visual theme applied to every class name referenced by earlier tasks (`.rating-stars*`, `.rating-widget*`, `.album-page*`, `.crate-page`, `.recommendations-page`, `.search-bar*`, `.home-page*`, `.site-header*`).

- [ ] **Step 1: Write the search bar**

`src/components/SearchBar.tsx`:
```tsx
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

type SearchResultAlbum = {
  id: string;
  title: string;
  artist: string;
  releaseYear: number | null;
  coverUrl: string | null;
};

export function SearchBar() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultAlbum[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setStatus("loading");
    try {
      const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      setResults(data.albums);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="search-bar">
      <form onSubmit={handleSearch}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search albums or artists"
        />
        <button type="submit" disabled={status === "loading"}>
          {status === "loading" ? "Searching..." : "Search"}
        </button>
      </form>
      {status === "error" && <p>Couldn&apos;t reach the catalog, try again.</p>}
      <ul className="search-bar__results">
        {results.map((album) => (
          <li key={album.id}>
            <Link href={`/album/${album.id}`}>
              {album.coverUrl && (
                <img src={album.coverUrl} alt={album.title} width={48} height={48} />
              )}
              <span>
                {album.title} — {album.artist} ({album.releaseYear ?? "?"})
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 2: Write the search page**

`src/app/search/page.tsx`:
```tsx
import { SearchBar } from "@/components/SearchBar";

export default function SearchPage() {
  return (
    <main className="search-page">
      <h1>Search</h1>
      <SearchBar />
    </main>
  );
}
```

- [ ] **Step 3: Rewrite the homepage**

`src/app/page.tsx`:
```tsx
import Link from "next/link";
import { SignedIn, SignedOut } from "@clerk/nextjs";

export default function HomePage() {
  return (
    <main className="home-page">
      <h1 className="home-page__title">Jukebox</h1>
      <p className="home-page__tagline">Rate what you&apos;ve heard. Discover what&apos;s next.</p>
      <div className="home-page__actions">
        <SignedOut>
          <Link href="/sign-up">Create an account</Link>
          <Link href="/sign-in">Sign in</Link>
        </SignedOut>
        <SignedIn>
          <Link href="/search">Search albums</Link>
          <Link href="/crate">My Crate</Link>
          <Link href="/recommendations">Recommendations</Link>
        </SignedIn>
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Add the header nav to the layout**

`src/app/layout.tsx`:
```tsx
import { ClerkProvider, SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import "./globals.css";

export const metadata = {
  title: "Jukebox",
  description: "Rate albums. Discover what's next.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>
          <header className="site-header">
            <Link href="/" className="site-header__logo">
              Jukebox
            </Link>
            <nav className="site-header__nav">
              <SignedIn>
                <Link href="/search">Search</Link>
                <Link href="/crate">My Crate</Link>
                <Link href="/recommendations">Recommendations</Link>
                <UserButton />
              </SignedIn>
              <SignedOut>
                <SignInButton />
              </SignedOut>
            </nav>
          </header>
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
```

- [ ] **Step 5: Write the global stylesheet**

`src/app/globals.css`:
```css
:root {
  --bg: #14100d;
  --bg-elevated: #1f1a15;
  --fg: #f2ece1;
  --fg-muted: #a89c8a;
  --accent: #c99a52;
  --border: rgba(242, 236, 225, 0.12);
  --serif: Georgia, "Times New Roman", serif;
  --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: var(--sans);
}

a {
  color: inherit;
  text-decoration: none;
}

.site-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24px 40px;
  border-bottom: 1px solid var(--border);
}

.site-header__logo {
  font-family: var(--serif);
  font-size: 24px;
}

.site-header__nav {
  display: flex;
  align-items: center;
  gap: 24px;
  font-size: 14px;
  color: var(--fg-muted);
}

.home-page {
  padding: 120px 40px;
  text-align: center;
}

.home-page__title {
  font-family: var(--serif);
  font-size: 56px;
  margin-bottom: 12px;
}

.home-page__tagline {
  color: var(--fg-muted);
  margin-bottom: 32px;
}

.home-page__actions {
  display: flex;
  justify-content: center;
  gap: 24px;
}

.search-bar form {
  display: flex;
  gap: 12px;
  margin-bottom: 24px;
}

.search-bar input {
  flex: 1;
  padding: 10px 14px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  color: var(--fg);
  border-radius: 6px;
}

.search-bar__results {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.search-bar__results li a {
  display: flex;
  align-items: center;
  gap: 12px;
}

.album-page {
  max-width: 640px;
  margin: 0 auto;
  padding: 60px 40px;
}

.album-page__cover {
  width: 240px;
  height: 240px;
  object-fit: cover;
  border-radius: 4px;
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.5);
}

.album-page__title {
  font-family: var(--serif);
  font-size: 32px;
  margin: 24px 0 4px;
}

.album-page__artist {
  color: var(--fg-muted);
  margin-bottom: 16px;
}

.rating-stars {
  display: flex;
  gap: 2px;
  font-size: 28px;
  color: var(--accent);
}

.rating-stars__star {
  position: relative;
  display: inline-block;
  width: 1em;
}

.rating-stars__star::before {
  content: "☆";
  color: var(--fg-muted);
}

.rating-stars__fill {
  position: absolute;
  inset: 0;
  overflow: hidden;
  color: var(--accent);
}

.rating-stars__fill::before {
  content: "★";
}

.rating-stars__half {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 50%;
  cursor: pointer;
  z-index: 1;
}

.rating-stars__half--left {
  left: 0;
}

.rating-stars__half--right {
  left: 50%;
}

.rating-widget {
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rating-widget__review {
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  color: var(--fg);
  border-radius: 6px;
  padding: 10px;
  min-height: 80px;
}

.rating-widget__submit {
  align-self: flex-start;
  padding: 8px 16px;
  background: var(--accent);
  border: none;
  border-radius: 6px;
  color: var(--bg);
  cursor: pointer;
}

.crate-page,
.recommendations-page,
.search-page {
  padding: 60px 40px;
}

.crate-page h1,
.recommendations-page h1,
.search-page h1 {
  font-family: var(--serif);
  font-size: 32px;
  margin-bottom: 32px;
}
```

- [ ] **Step 6: Verify the full app manually**

Run: `cd ~/jukebox && npm run build && npm run dev`
Walk through: homepage → sign up → search for a real artist/album → open a result → rate it with half-stars and an optional review → visit My Crate and confirm the album appears with the hover-pull-forward interaction → visit Recommendations and confirm related albums appear (may be sparse with only one rated album, which is expected).
Stop the dev server when done.

- [ ] **Step 7: Run the full test suite**

Run: `cd ~/jukebox && npm test`
Expected: all test files pass.

- [ ] **Step 8: Commit**

```bash
cd ~/jukebox
git add -A
git commit -m "Add search page, homepage, header nav, and global styles"
```

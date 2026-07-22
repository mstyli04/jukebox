import { getSpotifyToken, fetchSpotifyWithBackoff } from "./client";
import { getArtistTags } from "@/lib/lastfm/client";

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
  // Spotify's docs say up to 50, but apps without extended quota get a 400
  // "Invalid limit" above 10 in practice (verified live, not documented).
  url.searchParams.set("limit", "10");

  const res = await fetchSpotifyWithBackoff(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`Spotify search failed: ${res.status}`);
  }

  const data = await res.json();
  const items: SpotifySearchItem[] = data.albums?.items ?? [];

  const artistGenresByArtistName = await fetchArtistGenres(
    items.map((item) => item.artists[0]?.name).filter((name): name is string => Boolean(name))
  );

  return items.map((item) => ({
    spotifyId: item.id,
    title: item.name,
    artist: item.artists.map((a) => a.name).join(", "),
    artistGenres: artistGenresByArtistName[item.artists[0]?.name] ?? [],
    coverUrl: item.images?.[0]?.url ?? null,
    releaseYear: item.release_date
      ? parseInt(item.release_date.slice(0, 4), 10)
      : null,
  }));
}

async function fetchArtistGenres(
  artistNames: string[]
): Promise<Record<string, string[]>> {
  const uniqueNames = [...new Set(artistNames)];
  if (uniqueNames.length === 0) return {};

  const tagsByName = await Promise.all(
    uniqueNames.map(async (name) => [name, await getArtistTags(name)] as const)
  );

  return Object.fromEntries(tagsByName);
}

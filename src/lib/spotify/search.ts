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

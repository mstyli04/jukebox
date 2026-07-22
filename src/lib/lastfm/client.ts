const MAX_TAGS = 5;

type LastfmTopTagsResponse = {
  toptags?: {
    tag?: Array<{ name: string; count?: number; url?: string }>;
  };
  error?: number;
  message?: string;
};

export async function getArtistTags(
  artistName: string,
  fetchImpl: typeof fetch = fetch
): Promise<string[]> {
  try {
    const url = new URL("https://ws.audioscrobbler.com/2.0/");
    url.searchParams.set("method", "artist.gettoptags");
    url.searchParams.set("artist", artistName);
    url.searchParams.set("api_key", process.env.LASTFM_API_KEY ?? "");
    url.searchParams.set("format", "json");

    const res = await fetchImpl(url);
    if (!res.ok) {
      return [];
    }

    const data = (await res.json()) as LastfmTopTagsResponse;
    if (data.error) {
      return [];
    }

    const tags = data.toptags?.tag ?? [];
    return tags.slice(0, MAX_TAGS).map((tag) => tag.name.toLowerCase());
  } catch {
    return [];
  }
}

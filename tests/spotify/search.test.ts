import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/spotify/client", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getSpotifyToken: vi.fn().mockResolvedValue("test-token"),
  };
});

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
          toptags: {
            tag: [
              { name: "dream pop", count: 100, url: "https://www.last.fm/tag/dream+pop" },
              { name: "shoegaze", count: 80, url: "https://www.last.fm/tag/shoegaze" },
            ],
            "@attr": { artist: "Halide Moon" },
          },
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

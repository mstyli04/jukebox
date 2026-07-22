import { describe, it, expect, vi, beforeEach } from "vitest";

import { getArtistTags } from "@/lib/lastfm/client";

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("getArtistTags", () => {
  it("maps a successful Last.fm response into an array of tag names, capped to 5", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        toptags: {
          tag: [
            { name: "alternative rock", count: 100, url: "https://www.last.fm/tag/alternative+rock" },
            { name: "electronic", count: 80, url: "https://www.last.fm/tag/electronic" },
            { name: "experimental", count: 70, url: "https://www.last.fm/tag/experimental" },
            { name: "art rock", count: 60, url: "https://www.last.fm/tag/art+rock" },
            { name: "90s", count: 50, url: "https://www.last.fm/tag/90s" },
            { name: "british", count: 40, url: "https://www.last.fm/tag/british" },
          ],
          "@attr": { artist: "Radiohead" },
        },
      }),
    });

    const tags = await getArtistTags("Radiohead", fetchMock);

    expect(tags).toEqual([
      "alternative rock",
      "electronic",
      "experimental",
      "art rock",
      "90s",
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calledUrl = fetchMock.mock.calls[0][0].toString();
    expect(calledUrl).toContain("method=artist.gettoptags");
    expect(calledUrl).toContain("artist=Radiohead");
  });

  it("returns [] when Last.fm responds with an error body (HTTP 200)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        error: 6,
        message: "The artist you supplied could not be found",
      }),
    });

    const tags = await getArtistTags("Some Nonexistent Artist", fetchMock);

    expect(tags).toEqual([]);
  });

  it("returns [] when the HTTP request itself fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    });

    const tags = await getArtistTags("Radiohead", fetchMock);

    expect(tags).toEqual([]);
  });

  it("returns [] when fetch throws a network exception", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("network down"));

    const tags = await getArtistTags("Radiohead", fetchMock);

    expect(tags).toEqual([]);
  });
});

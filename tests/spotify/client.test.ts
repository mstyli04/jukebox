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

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

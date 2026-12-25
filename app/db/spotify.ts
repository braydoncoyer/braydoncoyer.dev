import "server-only";

export type CurrentlyPlaying = {
  albumImageUrl: string;
  albumName: string;
  albumId: string;
  artist: string;
  artistId: string;
  isPlaying: boolean;
  songUrl: string;
  title: string;
};

// Spotify normally answers in well under a second. Give up on a call after this
// long so a slow or hung Spotify cannot hold requests open.
const TIMEOUT_MS = 3000;

// Reused by every request this server instance handles until shortly before it
// expires.
let cachedToken: { value: string; expiresAt: number } | null = null;

// Get the access token from Spotify
async function getAccessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }

  const basic = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`,
  ).toString("base64");
  const params = new URLSearchParams();
  params.append("grant_type", "refresh_token");
  params.append("refresh_token", process.env.SPOTIFY_REFRESH_TOKEN!);

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Spotify token request failed (${response.status})`);
  }

  const { access_token, expires_in } = await response.json();
  if (!access_token) throw new Error("Spotify returned no access token");

  // Renew a minute early. Without a lifetime, do not reuse the token.
  cachedToken = {
    value: access_token,
    expiresAt: Date.now() + ((expires_in ?? 0) - 60) * 1000,
  };
  return cachedToken.value;
}

async function requestCurrentlyPlaying(accessToken: string) {
  return fetch("https://api.spotify.com/v1/me/player/currently-playing", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

async function loadCurrentlyPlaying(): Promise<CurrentlyPlaying | null> {
  let response = await requestCurrentlyPlaying(await getAccessToken());

  // The cached token was revoked or expired early: get a new one, once.
  if (response.status === 401) {
    cachedToken = null;
    response = await requestCurrentlyPlaying(await getAccessToken());
  }

  if (response.status === 204) return null;
  if (!response.ok) {
    throw new Error(`Spotify player request failed (${response.status})`);
  }

  const song = await response.json();
  const album = song?.item?.album;
  const albumImageUrl = album?.images?.[0]?.url;
  // Podcast episodes and local files have no album (art) to show.
  if (!albumImageUrl) return null;

  return {
    albumImageUrl,
    albumName: album.name,
    albumId: album.id,
    // @ts-ignore
    artist: song.item.artists.map((_artist) => _artist.name).join(", "),
    artistId: song.item.artists[0]?.id || "",
    isPlaying: song.is_playing,
    songUrl: song.item.external_urls.spotify,
    title: song.item.name,
  };
}

let inFlight: Promise<CurrentlyPlaying | null> | null = null;

// Get the currently playing song from Spotify, or null if nothing is playing.
// Throws if Spotify fails. Simultaneous callers share one request.
export function getCurrentlyPlaying() {
  inFlight ??= loadCurrentlyPlaying().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

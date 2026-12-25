import { getCurrentlyPlaying } from "@/app/db/spotify";

// Never run at build time. The CDN cache below bounds how old a song can get;
// ISR would hand the first visitor after a quiet spell an hours-old song.
export const dynamic = "force-dynamic";

// Shared by all visitors: fresh for 30s, then served for up to 30s more while
// the CDN refreshes it, so an answer is never older than 60s.
const CACHE_ANSWER =
  "public, max-age=0, s-maxage=30, stale-while-revalidate=30";
// A Spotify failure is kept just long enough to stop a pile-up of retries.
const CACHE_FAILURE = "public, max-age=0, s-maxage=10";

// The song that is playing, or null when nothing is or Spotify is unavailable.
export async function GET() {
  try {
    const playing = await getCurrentlyPlaying();
    return Response.json(playing, {
      headers: { "Cache-Control": CACHE_ANSWER },
    });
  } catch (error) {
    console.error(
      "Error fetching Spotify data:",
      error instanceof Error ? error.message : "unknown error",
    );
    return Response.json(null, { headers: { "Cache-Control": CACHE_FAILURE } });
  }
}

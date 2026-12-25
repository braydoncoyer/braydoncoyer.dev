import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createSupabaseAdminClient } from "./supabase/server";

// PostgREST returns at most 1000 rows per request by default.
const PAGE_SIZE = 1000;
const TIMEOUT_MS = 3000;

// Throws on failure so that unstable_cache never stores a bad result.
async function fetchViewCounts() {
  const supabase = await createSupabaseAdminClient();
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const counts: Record<string, number> = {};

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("article_views")
      .select("slug, view_count")
      .order("slug")
      .range(from, from + PAGE_SIZE - 1)
      .abortSignal(signal);

    if (error) throw new Error(`Failed to load view counts: ${error.message}`);

    for (const row of data) counts[row.slug] = row.view_count;
    if (data.length < PAGE_SIZE) return counts;
  }
}

// Shared between requests for up to a minute. The minute is part of the key, so
// an old entry is never served while a refresh runs in the background: Next
// doesn't keep the function alive for a refresh started inside a streamed
// component, and it could be cut off when the response ends.
const getCachedViewCounts = unstable_cache(
  (_minute: number) => fetchViewCounts(),
  ["article-view-counts"],
  { revalidate: 60 },
);

// React's cache makes every article in one render share a single lookup.
const getViewCounts = cache(() =>
  getCachedViewCounts(Math.floor(Date.now() / 60_000)),
);

export async function getViewCount(slug: string) {
  try {
    return (await getViewCounts())[slug] || 0;
  } catch {
    return 0;
  }
}

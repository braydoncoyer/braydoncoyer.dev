import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createSupabaseAdminClient } from "./supabase/server";

// Supabase caps the rows per request (1000 by default, configurable), so keep
// reading until the reported total is reached.
const PAGE_SIZE = 1000;
const TIMEOUT_MS = 3000;

// Throws on failure so that unstable_cache never stores a bad result.
async function fetchViewCounts() {
  const supabase = await createSupabaseAdminClient();
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const counts: Record<string, number> = {};

  let loaded = 0;
  while (true) {
    const { data, count, error } = await supabase
      .from("article_views")
      .select("slug, view_count", { count: "exact" })
      .order("slug")
      .range(loaded, loaded + PAGE_SIZE - 1)
      .abortSignal(signal);

    if (error) throw new Error(`Failed to load view counts: ${error.message}`);

    for (const row of data) counts[row.slug] = row.view_count;
    loaded += data.length;
    if (data.length === 0 || loaded >= (count ?? 0)) return counts;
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

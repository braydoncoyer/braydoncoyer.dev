import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createSupabaseAdminClient } from "./supabase/server";

// Supabase caps the rows per request (1000 by default, configurable), so keep
// reading until the reported total is reached.
const PAGE_SIZE = 1000;
const TIMEOUT_MS = 3000;

// Throws on failure so that unstable_cache never stores a bad result and keeps
// the last good one.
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

// Only call this from pages that are built ahead of time (`revalidate`). While
// such a page refreshes, Next waits for counts older than a minute to reload,
// and falls back to the old ones when that fails. In a page rendered per
// request it would serve the old ones and reload in the background, where the
// reload can be cut off when the response ends.
const getCachedViewCounts = unstable_cache(
  fetchViewCounts,
  ["article-view-counts"],
  { revalidate: 60 },
);

// React's cache makes every article in one render share a single lookup.
const getViewCounts = cache(async () => {
  try {
    return await getCachedViewCounts();
  } catch (error) {
    console.error("No view counts:", error);
    return null;
  }
});

// Resolves to null when the counts have never been loaded, so that a failure
// isn't shown as 0 reads.
export async function getViewCount(slug: string) {
  const counts = await getViewCounts();
  return counts && (counts[slug] ?? 0);
}

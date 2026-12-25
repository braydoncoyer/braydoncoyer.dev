"use client";

import { createContext, useContext, useEffect, useState } from "react";
import ArticleReactions from "./ArticleReactions";

type ArticleStats = {
  views: number | null;
  reactions: Record<string, number>;
  userReactions: string[];
};

const UNAVAILABLE: ArticleStats = {
  views: null,
  reactions: {},
  userReactions: [],
};

// Both live as long as the browser tab's page load. `counted` keeps Back,
// Forward and repeat visits from adding views; `inFlight` lets React strict
// mode's double mount share one request.
const counted = new Set<string>();
const inFlight = new Map<string, Promise<ArticleStats>>();

async function requestStats(slug: string): Promise<ArticleStats> {
  const response = await fetch(`/api/articles/${slug}/stats`, {
    method: counted.has(slug) ? "GET" : "POST",
    // Lets the view land even if the reader leaves right away.
    keepalive: true,
  });
  if (!response.ok) throw new Error(`Article stats: ${response.status}`);
  const stats: ArticleStats = await response.json();
  if (stats.views !== null) counted.add(slug);
  return stats;
}

function loadStats(slug: string): Promise<ArticleStats> {
  let request = inFlight.get(slug);
  if (!request) {
    request = requestStats(slug).finally(() => inFlight.delete(slug));
    inFlight.set(slug, request);
  }
  return request;
}

const StatsContext = createContext<ArticleStats | null>(null);

/**
 * Counts the view and loads the live numbers once the article is open.
 * Prefetching a link never mounts this, so it never counts.
 */
export function ArticleStatsProvider({
  slug,
  children,
}: {
  slug: string;
  children: React.ReactNode;
}) {
  const [stats, setStats] = useState<ArticleStats | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      loadStats(slug)
        .catch(() => UNAVAILABLE)
        .then((result) => active && setStats(result));
    };

    // Chrome can render a page the reader hasn't opened yet. Wait for them.
    const prerendering = (document as { prerendering?: boolean }).prerendering;
    if (prerendering) {
      document.addEventListener("prerenderingchange", load, { once: true });
    } else {
      load();
    }

    return () => {
      active = false;
      document.removeEventListener("prerenderingchange", load);
    };
  }, [slug]);

  return (
    <StatsContext.Provider value={stats}>{children}</StatsContext.Provider>
  );
}

export function ArticleViews() {
  const views = useContext(StatsContext)?.views;
  // Hold the width of a loaded count. On phones a wider row wraps, which would
  // move the title when the number arrives.
  if (!views) {
    return (
      <span className="relative before:invisible before:content-['00000_reads']">
        <span className="absolute left-0 top-0">...</span>
      </span>
    );
  }

  return (
    <span className="text-xs text-slate-200">
      {views} {views === 1 ? "read" : "reads"}
    </span>
  );
}

export function ArticleReactionsLoader({ slug }: { slug: string }) {
  const stats = useContext(StatsContext);
  // Same height as the loaded buttons, so nothing below moves.
  if (!stats) {
    return (
      <div className="my-6 flex h-[34px] items-center">
        Loading reactions...
      </div>
    );
  }

  return (
    <ArticleReactions
      slug={slug}
      initialReactions={stats.reactions}
      initialUserReactions={stats.userReactions}
    />
  );
}

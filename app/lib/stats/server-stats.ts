"use server";

import { createSupabaseAdminClient } from "../supabase/server";
import { posts } from "#site/content";
import { cachedStat } from "./cached-stat";
import type { ServerStats, ReactionType, ArticleMetric } from "./types";

const VALID_REACTIONS: ReactionType[] = [
  "like",
  "heart",
  "celebrate",
  "insightful",
];

const REVALIDATE_SECONDS = 3600; // Every hour
const TIMEOUT_MS = 10_000;

function getTopArticles(counts: [slug: string, count: number][]) {
  return counts
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([slug, count]): ArticleMetric => {
      const post = posts.find((p) => p.slug === slug);
      return {
        slug,
        title: post?.title || slug,
        count,
        imageName: post?.imageName,
      };
    });
}

const getViews = cachedStat(
  "views",
  async () => {
    const supabase = await createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("article_views")
      .select("slug, view_count")
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));

    if (error) throw new Error(error.message);

    return {
      totalViews: data.reduce((sum, row) => sum + row.view_count, 0),
      topViewedArticles: getTopArticles(
        data.map((row) => [row.slug, row.view_count]),
      ),
    };
  },
  REVALIDATE_SECONDS,
);

const getReactions = cachedStat(
  "reactions",
  async () => {
    const supabase = await createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("article_reactions")
      .select("article_slug, reaction_type, count")
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));

    if (error) throw new Error(error.message);

    const reactionsByType: Record<ReactionType, number> = {
      like: 0,
      heart: 0,
      celebrate: 0,
      insightful: 0,
    };
    const reactionsPerArticle: Record<string, number> = {};

    data.forEach((row) => {
      if (VALID_REACTIONS.includes(row.reaction_type as ReactionType)) {
        reactionsByType[row.reaction_type as ReactionType] += row.count;
      }
      reactionsPerArticle[row.article_slug] =
        (reactionsPerArticle[row.article_slug] || 0) + row.count;
    });

    return {
      totalReactions: Object.values(reactionsByType).reduce(
        (sum, count) => sum + count,
        0,
      ),
      reactionsByType,
      topReactedArticles: getTopArticles(Object.entries(reactionsPerArticle)),
    };
  },
  REVALIDATE_SECONDS,
);

const getCommunityWallMessageCount = cachedStat(
  "community-wall-messages",
  async () => {
    const supabase = await createSupabaseAdminClient();
    const { count, error } = await supabase
      .from("messages")
      .select("*", { count: "exact", head: true })
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));

    // A failed HEAD request has no body, so the message can be empty.
    if (error || count === null) {
      throw new Error(error?.message || "No message count");
    }

    return count;
  },
  REVALIDATE_SECONDS,
);

export async function getServerStats(): Promise<ServerStats> {
  const [views, reactions, communityWallMessages] = await Promise.all([
    getViews(),
    getReactions(),
    getCommunityWallMessageCount(),
  ]);

  return {
    totalViews: views?.totalViews ?? null,
    totalReactions: reactions?.totalReactions ?? null,
    reactionsByType: reactions?.reactionsByType ?? null,
    topViewedArticles: views?.topViewedArticles ?? [],
    topReactedArticles: reactions?.topReactedArticles ?? [],
    communityWallMessages,
  };
}

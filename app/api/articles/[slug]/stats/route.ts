import { posts } from "#site/content";
import {
  getArticleReactions,
  getUserReactions,
  incrementViewCount,
} from "@/app/db/actions";
import { createSupabaseAdminClient } from "@/app/lib/supabase/server";

// The live numbers on an article. The article itself is static, so the browser
// asks for these after the page opens (see ArticleStats.tsx).

const TIMEOUT_MS = 3000;

type RouteProps = { params: Promise<{ slug: string }> };

// Reads the live row. The blog list's cached counts can be a minute old, which
// would show a reader a lower number than they just saw.
async function readViewCount(slug: string): Promise<number> {
  const supabase = await createSupabaseAdminClient();
  const { data } = await supabase
    .from("article_views")
    .select("view_count")
    .eq("slug", slug)
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS))
    .maybeSingle();
  return data?.view_count ?? 0;
}

async function respond(
  { params }: RouteProps,
  views: (slug: string) => Promise<number>,
) {
  const { slug } = await params;
  if (!posts.some((post) => post.slug === slug)) {
    return Response.json({ error: "Unknown article" }, { status: 404 });
  }

  const [viewCount, reactions, userReactions] = await Promise.all([
    views(slug),
    getArticleReactions(slug),
    getUserReactions(slug),
  ]);

  return Response.json(
    // Both view helpers return 0 when the database call fails.
    { views: viewCount || null, reactions, userReactions },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Reads the numbers without counting a view. */
export async function GET(_request: Request, props: RouteProps) {
  return respond(props, readViewCount);
}

/** Counts one view, then returns the numbers. */
export async function POST(_request: Request, props: RouteProps) {
  return respond(props, incrementViewCount);
}

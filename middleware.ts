import { createServerClient } from "@supabase/ssr";
import { withTimeout } from "@/app/lib/with-timeout";
import { NextResponse, type NextRequest } from "next/server";

// URLs that should return 410 Gone (crawler errors, never existed)
const GONE_URLS = [
  "/blog/themeContext",
  "/blog/README.template.md",
  "/blog/greeting",
  "/blog/m",
  "/blog/hello-world!",
];

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Return 410 Gone for URLs that never existed (tells Google to stop crawling)
  if (GONE_URLS.includes(pathname)) {
    return new NextResponse("Gone", { status: 410 });
  }

  // /blog/some-post.md serves the post as plain Markdown for agents and LLMs
  const markdownMatch = pathname.match(/^\/blog\/([^/]+)\.md$/);
  if (markdownMatch) {
    return NextResponse.rewrite(
      new URL(`/api/markdown/${markdownMatch[1]}`, request.url),
    );
  }

  // Everything else that gets here is the "Leave a note" window on the community
  // wall, the only page that reads the Supabase session.
  if (!pathname.startsWith("/community-wall")) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request: { headers: request.headers } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        // A long session is split over several cookies, so write them all to
        // one response. Rebuilding it per cookie would keep only the last.
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({
            request: { headers: request.headers },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Don't keep the page waiting when the auth server doesn't answer.
  await withTimeout(supabase.auth.getUser(), 3000);

  return response;
}

// Starting this function after a quiet spell can take most of a second, and a
// page waits for it even when the page itself is cached. So list only the paths
// that need it instead of matching everything.
export const config = {
  matcher: [
    {
      source: "/community-wall",
      has: [{ type: "query", key: "show", value: "true" }],
    },
    "/blog/:slug.md",
    "/blog/themeContext",
    "/blog/greeting",
    "/blog/m",
    "/blog/hello-world!",
  ],
};

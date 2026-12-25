import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { siteMetadata } from "@/app/data/siteMetadata";
import { withTimeout } from "@/app/lib/with-timeout";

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

  // Send the production *.vercel.app hosts to the real domain so search
  // engines stop indexing a duplicate copy of the site. Preview deployments
  // keep working on their own URLs.
  const host = request.headers.get("host") ?? "";
  if (process.env.VERCEL_ENV === "production" && host.endsWith(".vercel.app")) {
    return NextResponse.redirect(
      new URL(`${pathname}${request.nextUrl.search}`, siteMetadata.siteUrl),
      308,
    );
  }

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

  // Only the community wall reads the Supabase session, so no other path has to
  // wait for the auth check.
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

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * and files in public/ with an image, audio or PDF extension.
     * Feel free to modify this pattern to include more paths.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpe?g|gif|svg|webp|avif|mp3|pdf)$).*)",
  ],
};

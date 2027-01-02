import { getCollection } from "astro:content";
import type { APIContext } from "astro";

export async function GET(context: APIContext) {
  const posts = (await getCollection("posts", ({ data }) => !data.draft)).sort(
    (a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf(),
  );
  const site = context.site!.href.replace(/\/$/, "");

  const body = [
    "# Braydon Coyer",
    "",
    "I’m a tinkerer at heart. I like taking things apart, figuring out how they work, and putting them back together a little differently. Sometimes, a little better.",
    "",
    "## Writing",
    "",
    ...posts.map((post) => {
      const url = `${site}/blog/${post.id}`;
      return `- [${post.data.title}](${url}): ${post.data.summary}`;
    }),
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

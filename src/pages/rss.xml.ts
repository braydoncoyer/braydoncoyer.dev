import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";

export async function GET(context: APIContext) {
  const posts = (await getCollection("posts", ({ data }) => !data.draft)).sort(
    (a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf(),
  );

  return rss({
    title: "Braydon Coyer",
    description:
      "I'm Braydon, a senior front-end engineer, blogger and international speaker. Welcome to my corner of the internet!",
    site: context.site ?? "https://www.braydoncoyer.dev",
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.summary,
      pubDate: post.data.publishedAt,
      link: `/blog/${post.id}`,
      categories: post.data.categories,
    })),
  });
}

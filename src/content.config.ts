import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const posts = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/blog" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      publishedAt: z.coerce.date(),
      summary: z.string(),
      image: image().optional(),
      categories: z.array(z.string()),
      canonicalUrl: z.url().optional(),
      draft: z.boolean().default(false),
      audioFile: z.string().optional(),
    }),
});

export const collections = { posts };

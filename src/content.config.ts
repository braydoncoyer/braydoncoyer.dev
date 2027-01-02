import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { museumLoader } from "./content/loaders/museum";
import { museumArtifactSchema } from "./lib/museum";

function parsePublishedAt(value: string | Date): Date {
  if (value instanceof Date) return value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00.000Z`);
  }
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) {
    return new Date(`${value.replace(" ", "T")}.000Z`);
  }
  return new Date(value);
}

const posts = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/blog" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      publishedAt: z.union([z.string(), z.date()]).transform(parsePublishedAt),
      summary: z.string(),
      image: image().optional(),
      categories: z.array(z.string()),
      canonicalUrl: z.url().optional(),
      draft: z.boolean().default(false),
      audioFile: z.string().optional(),
    }),
});

const museum = defineCollection({
  loader: museumLoader(),
  schema: museumArtifactSchema,
});

export const collections = { posts, museum };

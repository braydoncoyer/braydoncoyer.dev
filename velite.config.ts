import { defineConfig, defineCollection, s } from "velite";
import rehypeRaw from "rehype-raw";
import path from "path";
import sharp from "sharp";
import {
  TocHeading,
  extractHeadingsFromMdx,
} from "./app/lib/toc-utils";

const computedFields = <T extends { slug: string }>(data: T) => ({
  ...data,
  slugAsParams: data.slug.split("/").slice(1).join("/"),
});

// Adds the real size to our own images in articles, so the page can keep the
// right space for them before they load.
const remarkImageSize = () => async (tree: any) => {
  const images: any[] = [];
  const collect = (node: any) => {
    if (node.type === "image" && /^\/(blog|article-images)\//.test(node.url)) {
      images.push(node);
    }
    node.children?.forEach(collect);
  };
  collect(tree);

  await Promise.all(
    images.map(async (node) => {
      try {
        const file = path.join("public", decodeURI(node.url));
        const { width, height } = await sharp(file).metadata();
        node.data = { ...node.data, hProperties: { width, height } };
      } catch {
        // An error here would leave the whole article out of the site.
        console.warn(`No size for ${node.url}: is the file in public/?`);
      }
    }),
  );
};

export const posts = defineCollection({
  name: "Blog", // collection type name
  pattern: "./blog/*.mdx", // content files glob pattern
  schema: s
    .object({
      title: s.string(), // .max(69),
      publishedAt: s.isodate(), // input Date-like string, output ISO Date string.
      summary: s.string(), //.max(69),
      imageName: s.string(),
      categories: s.array(s.string()),
      slug: s.custom().transform((_, { meta }) => {
        return meta.basename?.replace(/\.mdx$/, "") || "";
      }),
      code: s.mdx(),
      canonicalUrl: s.string().optional(),
      draft: s.boolean().default(false),
      audioFile: s.string().optional(), // Audio file name (e.g., "article-slug.mp3")
    })
    .transform((data, { meta }) => {
      // Extract headings from raw MDX content for table of contents
      const rawContent = (meta as { content?: string }).content || "";
      const headings = extractHeadingsFromMdx(rawContent);

      return {
        ...computedFields(data),
        headings,
      };
    }),
});

export const changelogItems = defineCollection({
  name: "Changelog", // collection type name
  pattern: "./changelog/*.mdx", // content files glob pattern
  schema: s
    .object({
      title: s.string(), // .max(69),
      publishedAt: s.isodate(), // input Date-like string, output ISO Date string.
      imageName: s.string().optional(),
      slug: s.custom().transform((_, { meta }) => {
        return meta.basename?.replace(/\.mdx$/, "") || "";
      }),
      code: s.mdx(),
      draft: s.boolean().default(false),
    })
    .transform(computedFields),
});

export default defineConfig({
  root: "content",
  output: {
    data: ".velite",
    assets: "public/static",
    base: "/static/",
    name: "[name]-[hash:6].[ext]",
    clean: true,
  },
  collections: { posts, changelogItems },
  mdx: {
    rehypePlugins: [
      [rehypeRaw, { passThrough: ['mdxJsxFlowElement', 'mdxJsxTextElement', 'mdxTextExpression', 'mdxFlowExpression'] }]
    ],
    remarkPlugins: [remarkImageSize],
  },
});

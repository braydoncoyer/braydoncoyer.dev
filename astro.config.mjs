// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import mdx from "@astrojs/mdx";
import { satteri } from "@astrojs/markdown-satteri";
import tailwindcss from "@tailwindcss/vite";
import { firstImagePriority } from "./src/markdown/first-image-priority.mjs";

export default defineConfig({
  site: "https://www.braydoncoyer.dev",
  output: "static",
  trailingSlash: "never",
  adapter: cloudflare({
    imageService: "compile",
    prerenderEnvironment: "node",
  }),
  session: false,
  build: {
    format: "file",
  },
  image: {
    service: {
      entrypoint: "./src/image-service.mjs",
      config: {
        webp: {
          quality: 75,
        },
      },
    },
    layout: "constrained",
    responsiveStyles: true,
    breakpoints: [640, 750, 828, 1080, 1280, 1440, 1920],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.convex.cloud",
      },
    ],
  },
  markdown: {
    processor: satteri({
      hastPlugins: [firstImagePriority()],
    }),
  },
  integrations: [
    mdx(),
    {
      name: "preview-fixtures",
      hooks: {
        "astro:config:setup": ({ injectRoute }) => {
          if (process.env.PREVIEW_FIXTURES !== "1") return;
          injectRoute({
            pattern: "/speaking-preview-fixture",
            entrypoint: "./src/fixtures/speaking-preview-fixture.astro",
          });
        },
      },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});

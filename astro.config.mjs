// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

export default defineConfig({
  site: "https://www.braydoncoyer.dev",
  output: "static",
  trailingSlash: "never",
  build: {
    format: "file",
  },
  integrations: [mdx()],
  redirects: {
    "/blog": "/",
    "/index.html": "/",
    "/newsletter": "/",
    "/blog/you-don't-need-a-cs-degree-to-land-a-web-development-job":
      "/blog/you-dont-need-a-cs-degree-to-land-a-web-development-job",
    "/blog/gatsbyconf-2021-gatsby-v3-and-the":
      "/blog/gatsbyconf-2021-gatsby-v3-and-the-new-gatsby-image",
    "/archives/v1": "https://wizardly-payne-b3707b.netlify.app/",
    "/archives/v2": "https://braydoncoyer-2hvriu779-braydon-coyer.vercel.app/",
    "/archives/v3": "https://braydoncoyer-dev-git-v3-braydon-coyer.vercel.app/",
    "/archives/v4": "https://braydoncoyer.framer.website/",
    "/blog/how-to-enable-preview-mode-in-next.js-for-your-cms":
      "/blog/how-to-enable-preview-mode-in-next-js-for-your-cms",
    "/blog/setting-yourself-up-for-success-how-i-define-mvp-(minimal-viable-product)":
      "/blog/how-i-define-mvp",
  },
});

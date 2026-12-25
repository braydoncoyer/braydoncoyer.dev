const isDev = process.argv.indexOf("dev") !== -1;
const isBuild = process.argv.indexOf("build") !== -1;
if (!process.env.VELITE_STARTED && (isDev || isBuild)) {
  process.env.VELITE_STARTED = "1";
  const { build } = await import("velite");
  await build({ watch: isDev, clean: !isDev });
}

/** @type {import('next').NextConfig} */
const config = {
  trailingSlash: false,
  // The social card routes read images from public/ by name, so Next would pack
  // all of public/ into them, article audio included, and every server function
  // on the site would start more slowly.
  outputFileTracingExcludes: {
    // Needs only the article images and its overlay.
    "/api/og": ["./public/!(blog|braydoncoyer_og_overlay.png){,/**/*}"],
    // Drawn at build time, never while the site is running.
    "/og/*": ["./public/**/*"],
  },
  async headers() {
    return [
      {
        // Let browsers reuse images and audio from public/ for an hour instead
        // of rechecking every file on every visit. The names are not hashed, so
        // keep this short: a replaced file, or a 404 for a missing one, can be
        // remembered for that long.
        // _next/ files are hashed and already cached for a year.
        source:
          "/:file((?!_next/|api/).+\\.(?:png|jpg|jpeg|gif|svg|webp|avif|mp3))",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600" }],
      },
    ];
  },
  async redirects() {
    return [
      // Handle trailing slashes on blog posts (Google Search Console 404s)
      {
        source: "/blog/:slug/",
        destination: "/blog/:slug",
        permanent: true,
      },
      // Handle www to non-www (if needed by hosting)
      {
        source: "/index.html",
        destination: "/",
        permanent: true,
      },
      // Newsletter page redirect (no dedicated page exists)
      {
        source: "/newsletter",
        destination: "/",
        permanent: true,
      },
      {
        source: "/newsletter/",
        destination: "/",
        permanent: true,
      },
      // Fix apostrophe encoding in URL
      {
        source: "/blog/you-don't-need-a-cs-degree-to-land-a-web-development-job",
        destination: "/blog/you-dont-need-a-cs-degree-to-land-a-web-development-job",
        permanent: true,
      },
      // Fix truncated Gatsby URL
      {
        source: "/blog/gatsbyconf-2021-gatsby-v3-and-the",
        destination: "/blog/gatsbyconf-2021-gatsby-v3-and-the-new-gatsby-image",
        permanent: true,
      },
      {
        source: "/archives/v1",
        destination: "https://wizardly-payne-b3707b.netlify.app/",
        permanent: true,
      },
      {
        source: "/archives/v2",
        destination: "https://braydoncoyer-2hvriu779-braydon-coyer.vercel.app/",
        permanent: true,
      },
      {
        source: "/archives/v3",
        destination:
          "https://braydoncoyer-dev-git-v3-braydon-coyer.vercel.app/",
        permanent: true,
      },
      {
        source: "/archives/v4",
        destination: "https://braydoncoyer.framer.website/",
        permanent: true,
      },
      {
        source: "/blog/how-to-enable-preview-mode-in-next.js-for-your-cms",
        destination: "/blog/how-to-enable-preview-mode-in-next-js-for-your-cms",
        permanent: true,
      },
      {
        source:
          "/blog/setting-yourself-up-for-success-how-i-define-mvp-(minimal-viable-product)",
        destination: "/blog/how-i-define-mvp",
        permanent: true,
      },
    ];
  },
};

export default config;

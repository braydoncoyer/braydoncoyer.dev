# braydoncoyer.dev

Static Astro blog for Braydon Coyer. Posts live in `src/content/blog`. Images live in `src/assets` and are optimized at build time.

## Commands

```bash
npm install
npm run dev
npm run check
npm run build
npm run preview
npm run verify
```

`npm run verify` checks `dist/` against the URL list pinned from the previous site in `fixtures/v4-urls.json`.

No environment variables are required to build. Node must be 22.23.4 or newer. `.nvmrc` pins 22.23.4.

## Cloudflare Workers Builds

This site is static assets only. `wrangler.jsonc` names the Worker `braydoncoyer-blog` and serves `./dist`. There is no Worker script and no SSR adapter.

Host redirects live in `public/_redirects`. That file is the source of truth. Astro copies it to `dist/_redirects`. `public/_headers` sets `Cache-Control: public, max-age=31536000, immutable` on `/_astro/*`.

When importing the repo in Workers Builds, use:

| Setting | Value |
| --- | --- |
| Root directory | `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Non-production deploy command | `npx wrangler versions upload` |
| Node version | `22.23.4` (from `.nvmrc`) |

Do not set runtime env vars. The build does not need any.

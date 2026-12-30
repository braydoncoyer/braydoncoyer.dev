# Agent notes

This repo is a static Astro 7 blog. `output` is `static`. There is no SSR adapter and no CSS framework.

Cloudflare serves `dist/` as Workers static assets. The Worker name in `wrangler.jsonc` is `braydoncoyer-blog`. Do not add a Worker script or the Astro Cloudflare adapter.

## Data

- Posts: `src/content/blog/*.mdx`
- Collection schema: `src/content.config.ts`
- Cover and body images: `src/assets/blog` and `src/assets/article-images`
- Audio files that posts reference: `public/audio`
- URL contract pinned from the previous site: `fixtures/v4-urls.json`
- Host redirects: `public/_redirects` (source of truth)
- Hashed asset cache headers: `public/_headers`

Post URLs are `/blog/<slug>` with no trailing slash. Draft posts still build at that path. The home page and RSS list only `draft: false` posts.

## Commands

- `npm run check`
- `npm run build`
- `npm run preview`
- `npm run verify`
- `npx wrangler dev --local` after a build, to exercise Cloudflare redirects and 404s

Do not add Tailwind or other styles unless asked. Braydon will add that later.

Node 22.23.4 or newer. `.nvmrc` pins 22.23.4.

## Verification

Follow `.cursor/skills/verify-blog/SKILL.md`.

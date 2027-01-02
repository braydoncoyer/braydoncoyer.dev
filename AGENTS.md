# Agent notes

This repo is an Astro 7 blog. Pages stay prerendered. The homepage footer health lines, visitor counts, and last-commit age are a server island. `POST /api/health` writes one KV record. An hourly cron writes Web Analytics visit totals to a second KV record.

Cloudflare serves the site as Worker `braydoncoyer-blog`. `wrangler.jsonc` binds KV namespace `NOW`, sets `CF_ACCOUNT_ID`, schedules the visits cron, and enables Worker cache.

## Data

- Posts: `src/content/blog/*.mdx`
- Collection schema: `src/content.config.ts`
- Cover and body images: `src/assets/blog` and `src/assets/article-images`
- Audio files that posts reference: `public/audio`
- URL contract pinned from the previous site: `fixtures/v4-urls.json`
- Host redirects: `public/_redirects` (source of truth)
- Hashed asset cache headers: `public/_headers`
- Footer live record: KV key `now`, type `NowRecord` in `src/lib/now.ts`
- Footer visits record: KV key `visits`, type `VisitsRecord` in `src/lib/visits.ts`

Post URLs are `/blog/<slug>` with no trailing slash. Draft posts still build at that path. The home page and RSS list only `draft: false` posts.

## Commands

- `npm run check`
- `npm run build`
- `npm run preview`
- `npm run verify`
- `npx wrangler dev --local` after a build, to exercise Cloudflare redirects, 404s, ingest, and the footer island
- `npx wrangler dev --local --test-scheduled` then `curl /cdn-cgi/local/scheduled` to run the visits cron
- `npm run verify-visits`

Copy `.dev.vars.example` to `.dev.vars` for local ingest. Do not write to the remote KV namespace from CI. Use local Wrangler or Miniflare.

Do not add Tailwind or other styles unless asked. Braydon will add that later.

Node 22.23.4 or newer. `.nvmrc` pins 22.23.4.

## Verification

Follow `.cursor/skills/verify-blog/SKILL.md`.

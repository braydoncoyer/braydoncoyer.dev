# braydoncoyer.dev

Astro blog for Braydon Coyer. Posts live in `src/content/blog`. Images live in `src/assets` and are optimized at build time.

The homepage is prerendered. A server island fills the footer health lines, visit counts, and the last-commit age from Worker KV. `POST /api/health` accepts Health Auto Export JSON and writes one KV record. An hourly cron reads Cloudflare Web Analytics and writes visit totals to a second KV record.

## Commands

```bash
npm install
npm run dev
npm run check
npm run build
npm run preview
npm run verify
```

`npm run verify` checks the built HTML against the URL list pinned from the previous site in `fixtures/v4-urls.json`.

Node must be 22.23.4 or newer. `.nvmrc` pins 22.23.4.

Local ingest needs a token. Copy `.dev.vars.example` to `.dev.vars` and set `HEALTH_INGEST_TOKEN`. After `npm run build`, run `npx wrangler dev --local`.

## Cloudflare Workers Builds

`wrangler.jsonc` names the Worker `braydoncoyer-blog`. The Astro Cloudflare adapter serves prerendered pages as static assets and runs the ingest route, the footer island, and the visits cron on the Worker.

KV namespace `braydoncoyer-blog-now` is bound as `NOW`. Preview deploys share that binding.

Host redirects live in `public/_redirects`. That file is the source of truth. Astro copies it into the build. Hashed `/_astro/*` files keep `Cache-Control: public, max-age=31536000, immutable`.

When importing the repo in Workers Builds, use:

| Setting | Value |
| --- | --- |
| Root directory | `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Non-production deploy command | `npx wrangler versions upload` |
| Node version | `22.23.4` (from `.nvmrc`) |

The last-commit line is computed at build time from git. If git metadata is missing, the build uses `WORKERS_CI_COMMIT_SHA`. If both are missing, the line is omitted.

## Health ingest

Set the Worker secret after merge. Do not put the token in Wrangler vars.

```bash
npx wrangler secret put HEALTH_INGEST_TOKEN
```

You can also add `HEALTH_INGEST_TOKEN` in the Cloudflare dashboard under the Worker settings.

Until that secret exists, `POST /api/health` returns 503.

### Health Auto Export

Create two REST API automations. Each automation sends one data type. The endpoint merges a metrics payload with a workouts payload.

`www.braydoncoyer.dev` still serves the Vercel v4 site, so `/api/health` on that host returns 404. Point Health Auto Export at the Worker URL below. After the custom domain moves to this Worker, change the URL to `https://www.braydoncoyer.dev/api/health`.

Shared settings:

| Setting | Value |
| --- | --- |
| Destination | REST API |
| URL | `https://braydoncoyer-blog.anthropic-radar.workers.dev/api/health` |
| Header | `Authorization` = `Bearer <HEALTH_INGEST_TOKEN>` |
| Format | JSON |
| Export Version | Version 2 |
| Date Range | Today, or Default |
| Sync Frequency | every 15 to 60 minutes |

Health Metrics automation:

- Select Active Energy and Sleep Analysis.
- Turn Summarize Data on.
- Time grouping Days is enough.

Workouts automation:

- Data type Workouts.
- Include Workout Metrics is optional. Route data is unused.

Health Auto Export does not export a sleep score. If `sleepScore` is missing, the footer shows hours only.

Calories hide when the stored Chicago date is not today. Sleep hides when hours are missing. Both health lines hide when `updatedAt` is older than 36 hours.

## Web Analytics

Every page loads the Cloudflare Web Analytics beacon from `src/layouts/Base.astro`. The beacon token is public.

The footer visitors line uses visit counts, not unique visitors. Web Analytics has no unique-visitor metric. The copy still says visitors to match the Paper mockup. An empty RUM group list is stored as 0. The footer hides the line until the current month has visits.

The cron queries `rumPageloadEventsAdaptiveGroups` for the current calendar month in America/Chicago. During the first three Chicago days of a month it also refreshes the previous month. Totals live in KV key `visits` as a map of `YYYY-MM` to visits. The year total is the sum of this year's stored months, so it does not depend on GraphQL retention.

Create an API token after merge:

1. Open the Cloudflare dashboard.
2. Go to Account API tokens.
3. Select Create Token, then Custom token.
4. Set Permissions to Account, Account Analytics, Read.
5. Create the token and copy it.

Then store it as a Worker secret. Do not put the token in Wrangler vars.

```bash
npx wrangler secret put CF_ANALYTICS_API_TOKEN --name braydoncoyer-blog
```

Until that secret exists, the cron logs and exits. The footer hides the visitors line when KV has no visits record.

Local cron:

```bash
npm run build
npx wrangler dev --local --test-scheduled
curl "http://127.0.0.1:8787/cdn-cgi/local/scheduled?cron=0+*+*+*+*"
```

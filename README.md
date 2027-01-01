# braydoncoyer.dev

Astro blog for Braydon Coyer. Posts live in `src/content/blog`. Images live in `src/assets` and are optimized at build time.

The homepage is prerendered. A server island fills the footer health lines and the last-commit age from Worker KV. `POST /api/health` accepts Health Auto Export JSON and writes one KV record.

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

`wrangler.jsonc` names the Worker `braydoncoyer-blog`. The Astro Cloudflare adapter serves prerendered pages as static assets and runs the ingest route plus the footer island on the Worker.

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

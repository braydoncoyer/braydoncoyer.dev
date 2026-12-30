---
name: verify-blog
description: Build the static Astro blog, check the pinned v4 URL contract against dist/, and smoke-test Cloudflare static assets with wrangler dev. Use when changing posts, routes, redirects, or images.
---

# Verify the blog

This skill drives the real static site. The user-facing surface is HTML pages, the RSS feed, and Cloudflare `_redirects` served from `wrangler dev --local`.

## Launch

From the repo root:

```bash
npm ci
npm run build
npx wrangler dev --local --ip 127.0.0.1 --port 8787
```

Ready when Wrangler prints a local URL and `curl -sI http://127.0.0.1:8787/` returns `200`.

No env vars. No Cloudflare login. No database. Two servers cannot share port 8787. If that port is taken, stop only the process you started, or pick another port and use it in every curl below.

Do not run `wrangler deploy` or `wrangler versions upload`.

Teardown: stop the Wrangler process you started. Do not kill by process name.

## Doctor

```bash
curl -sI http://127.0.0.1:8787/
test -f dist/index.html
test -f dist/_redirects
test -f dist/404.html
npx astro --version
npx wrangler --version
```

Expect HTTP 200, a built `dist/`, `_redirects`, `404.html`, Astro 7.x, and the project Wrangler.

## Drive

Build and check the URL contract first:

```bash
npm run check
npm run build
npm run verify
```

Then fetch the local Cloudflare server:

```bash
curl -s -o /dev/null -w "%{http_code} /\n" http://127.0.0.1:8787/
curl -s -o /dev/null -w "%{http_code} /blog/introducing-blogfolio-v5\n" http://127.0.0.1:8787/blog/introducing-blogfolio-v5
curl -s -o /dev/null -w "%{http_code} /blog/creating-the-jamstack-logo-with-css\n" http://127.0.0.1:8787/blog/creating-the-jamstack-logo-with-css
curl -s -o /dev/null -w "%{http_code} /blog/web-development-concepts-in-swiftui\n" http://127.0.0.1:8787/blog/web-development-concepts-in-swiftui
curl -s -o /dev/null -w "%{http_code} /rss.xml\n" http://127.0.0.1:8787/rss.xml
curl -sI http://127.0.0.1:8787/newsletter
curl -sI http://127.0.0.1:8787/blog/gatsbyconf-2021-gatsby-v3-and-the
curl -sI http://127.0.0.1:8787/archives/v1
curl -s -o /dev/null -w "%{http_code} /this-page-does-not-exist\n" http://127.0.0.1:8787/this-page-does-not-exist
```

Confirm a built post points at optimized assets:

```bash
python3 - << 'PY'
from pathlib import Path
import re
html = Path("dist/blog/introducing-blogfolio-v5.html").read_text()
srcs = re.findall(r'<img[^>]+src="([^"]+)"', html)
assert srcs, "no images"
assert all(src.startswith("/_astro/") for src in srcs), srcs
for src in srcs:
    assert Path("dist" + src).exists(), src
print(f"{len(srcs)} optimized images")
PY
```

## Evidence

Keep command stdout. A passing run shows `astro check` with 0 errors, `astro build` completing, `verify-urls` with 0 failed, Wrangler status 200 for home, posts, and RSS, 301 for redirects, and 404 for a missing path. `/_astro/` image files must exist in `dist/`.

## Cleanup

Stop the Wrangler process started for this run. Leave `dist/` and command logs in place.

## Helpers

- `scripts/verify-urls.mjs` checks `dist/` against `fixtures/v4-urls.json` and `public/_redirects`.
- `npm run verify` runs that script.

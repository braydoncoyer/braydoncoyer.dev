---
name: verify-blog
description: Build the static Astro blog, check the pinned v4 URL contract against dist/, and smoke-test astro preview. Use when changing posts, routes, redirects, or images.
---

# Verify the blog

This skill drives the real static site. The user-facing surface is HTML pages and the RSS feed served from `astro preview`.

## Launch

From the repo root:

```bash
npm install
npm run build
npx astro preview --host 127.0.0.1 --port 4321
```

Ready when preview prints `Local http://127.0.0.1:4321/` and `curl -sI http://127.0.0.1:4321/` returns `200`.

No env vars. No database. Two preview servers cannot share port 4321. If that port is taken, stop only the process you started, or pick another port and use it in every curl below.

Teardown: stop the preview process you started. Do not kill by process name.

## Doctor

```bash
curl -sI http://127.0.0.1:4321/
test -f dist/index.html
npx astro --version
```

Expect HTTP 200, a built `dist/index.html`, and Astro 7.x.

## Drive

Build and check the URL contract first:

```bash
npm run check
npm run build
npm run verify
```

Then fetch the live preview:

```bash
curl -s -o /dev/null -w "%{http_code} /\n" http://127.0.0.1:4321/
curl -s -o /dev/null -w "%{http_code} /blog/introducing-blogfolio-v5\n" http://127.0.0.1:4321/blog/introducing-blogfolio-v5
curl -s -o /dev/null -w "%{http_code} /blog/creating-the-jamstack-logo-with-css\n" http://127.0.0.1:4321/blog/creating-the-jamstack-logo-with-css
curl -s -o /dev/null -w "%{http_code} /rss.xml\n" http://127.0.0.1:4321/rss.xml
curl -s http://127.0.0.1:4321/newsletter | head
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

Keep command stdout. A passing run shows `astro check` with 0 errors, `astro build` completing, `verify-urls` with 0 failed, preview status 200 for home, posts, and RSS, and `/_astro/` image files present in `dist/`.

Redirects on `astro preview` are HTML meta-refresh pages and return 200. On Vercel, `vercel.json` issues the HTTP redirect.

## Cleanup

Stop the preview process started for this run. Leave `dist/` and command logs in place.

## Helpers

- `scripts/verify-urls.mjs` checks `dist/` against `fixtures/v4-urls.json`.
- `npm run verify` runs that script.

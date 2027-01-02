---
name: verify-blog
description: Build the static Astro blog, check the pinned v4 URL contract against dist/, smoke-test Cloudflare static assets with wrangler dev, compare the homepage to the shipped homepage baseline, and drive homepage writing-list and speaking-list previews. Use when changing posts, routes, redirects, images, cache headers, homepage layout, writing-list previews, or speaking-list previews.
---

# Verify the blog

This skill drives the built site. The user-facing surface is HTML pages, the RSS feed, Cloudflare `_redirects`, `/_astro/*` cache headers, `POST /api/health`, the homepage footer island, homepage writing-list previews, and homepage speaking-list previews served from `wrangler dev --local`.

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
test -f dist/client/index.html
test -f dist/client/_redirects
test -f dist/client/_headers
test -f dist/client/404.html
npx astro --version
npx wrangler --version
```

Expect HTTP 200, a built `dist/client/`, `_redirects`, `_headers`, `404.html`, Astro 7.x, and the project Wrangler.

## Drive

Build and check the URL contract first:

```bash
npm run check
npm run build
npm run verify
```

Homepage visual parity, after `npx astro preview --host 127.0.0.1 --port 4321`:

```bash
npm run visual-diff -- http://127.0.0.1:4321/
```

This writes `tests/visual/output/`. The baseline is `tests/visual/baseline/home-main-line-2x.png`, regenerated from the built homepage with `npm run visual-diff -- --update http://127.0.0.1:4321/`. The script exits non-zero when the shared-region diff is over 1.0%, when the homepage overflows at 320, 390, 640, or 768, when speaking or writing text boxes overlap, or when the LogicGate mark overlaps the word.

Writing-list previews, after Wrangler is up:

```bash
npm run verify-writing-previews -- http://127.0.0.1:8787/
```

This writes `tests/visual/output/writing-previews/`. It checks hover, a mouse click that must leave the card at the cursor, row-to-row movement that must not hide or replay the scale-in, a fast pass that must not flash the card, keyboard focus that anchors to the row, reduced motion, touch expand, JS-disabled links, gzipped feature JS, and that the homepage requests 0 preview images before hover.

Speaking-list previews, after a production build and Wrangler:

```bash
npm run verify-speaking-previews -- http://127.0.0.1:8787/
```

This writes `tests/visual/output/speaking-previews/`. It checks the four homepage talks, host pills, GitNation and YouTube cards, writing-to-speaking card reuse, keyboard focus, reduced motion, touch expand at 834 and 390, JS-disabled links, gzipped feature JS, 0 preview images before hover, and the Twitter Space and no-recording rows on `/speaking`.

Speaking page content parity, after Wrangler is up:

```bash
npm run verify-speaking-page -- http://127.0.0.1:8787/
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

Confirm a built post uses responsive images and that a hashed asset is cached:

```bash
python3 - << 'PY'
from pathlib import Path
import re
html = Path("dist/client/blog/introducing-blogfolio-v5.html").read_text()
imgs = re.findall(r"<img\b[^>]*>", html)
assert imgs, "no images"
assert all('srcset="' in img and 'sizes="' in img for img in imgs), imgs[0]
assert 'loading="eager"' in imgs[0] and 'fetchpriority="high"' in imgs[0]
assert all('loading="lazy"' in img for img in imgs[1:])
src = re.search(r'src="(/_astro/[^"]+)"', imgs[0]).group(1)
assert Path("dist/client" + src).exists(), src
print(src)
PY
curl -sI "http://127.0.0.1:8787$(python3 - << 'PY'
from pathlib import Path
import re
html = Path("dist/client/blog/introducing-blogfolio-v5.html").read_text()
print(re.search(r'src="(/_astro/[^"]+)"', html).group(1))
PY
)"
```

The asset response must include `Cache-Control: public, max-age=31536000, immutable`. HTML responses must not use that immutable policy.

## Evidence

Keep command stdout. A passing run shows `astro check` with 0 errors, `astro build` completing, `verify-urls` with 0 failed, Wrangler status 200 for home, posts, and RSS, 301 for redirects, and 404 for a missing path. Post images must have `srcset` and `sizes`. The first post image must be `loading="eager"` and `fetchpriority="high"`. `/_astro/` image files must exist in `dist/`. A `/_astro/` response must send the immutable cache header. The visual diff report must show HTTP 200, a 1440 DPR 2 screenshot, shared diff at or under 1.0%, and `scrollWidth` equal to `clientWidth` at 320, 390, 640, and 768. `verify-writing-previews` must exit 0, report gzipped feature JS at or under 2048 bytes, and report 0 preview image requests before hover. `verify-speaking-previews` must exit 0, keep one shared preview script, and show the host pill on YouTube and GitNation cards. `/speaking` must cover the Twitter Space and no-recording rows. `verify-speaking-page` must print every v4 speaking entry, show each distinct description at 1440 and 390, keep each description closer to its own title than to the next title, reject a description that repeats its title, reject a bios or headshots meta claim, check year grouping order with one year label per group, keep each 1440 year top within 2px of its group's first title, keep each 390 year label above its group, tap every speaking and homepage preview row at 390 and 834 without widening the page past the content column, keep every speaking row as wide as its column at 390, 500, and 639, expand a preview row from a tap 8px inside the column's right edge, open the Behind the Scenes card from the title hover and expand that title on the first tap, reject a speaking tap panel that repeats the visible description, keep homepage talks as the catalog objects, and exit 0.

## Cleanup

Stop the Wrangler process started for this run. Leave `dist/` and command logs in place.

## Helpers

- `scripts/verify-urls.mjs` checks `dist/client/` against `fixtures/v4-urls.json`, `public/_redirects`, RSS links, `_headers`, and responsive image markup.
- `npm run verify` runs that script.
- `scripts/visual-diff.mjs` screenshots the homepage at 1440 DPR 2 and at 320, 390, 640, and 768, then pixel-diffs the desktop shot against the shipped homepage baseline. Pass `--update` to rewrite that baseline from the current preview. Overlap checks read `data-speaking-row`, `data-speaking-title`, `data-writing-title`, `data-logicgate-mark`, and `data-logicgate-name`.
- `npm run visual-diff` runs that script.
- `scripts/verify-writing-previews.mjs` drives homepage writing previews against a running server.
- `npm run verify-writing-previews` runs that script.
- `scripts/verify-speaking-previews.mjs` drives homepage speaking previews against a running server, then covers Twitter Space and no-recording rows on `/speaking`.
- `npm run verify-speaking-previews` runs that script.
- `scripts/verify-speaking-page.mjs` checks `/speaking` against the v4 speaking page source, including visible descriptions, the meta description, and the year-rail grouping.
- `npm run verify-speaking-page` runs that script.

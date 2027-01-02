# Blog verification map

This directory is the maintained source for verifying the static blog. Read this index, then the matching feature file.

## Baseline preconditions

- Install with `npm ci` and build with `npm run build`.
- Serve `dist/` with `npx wrangler dev --local --ip 127.0.0.1 --port 8787`.
- Confirm `curl -sI http://127.0.0.1:8787/` returns 200.
- Do not drive a server you did not start.
- Do not run `wrangler deploy` or `wrangler versions upload`.

## Features

- [Home post list](./home.md) lists published posts at `/`.
- [Home writing previews](./writing-previews.md) covers hover cards, click position, row-to-row motion, touch expand, and the JS budget.
- [Home speaking previews](./speaking-previews.md) covers host pills, YouTube and GitNation cards, Twitter Space and no-recording rows on `/speaking`, touch expand, and the shared JS budget.
- [Post pages](./posts.md) serve every pinned `/blog/<slug>` URL with article HTML and optimized images.
- [RSS and redirects](./rss-and-redirects.md) covers `/rss.xml`, `_redirects`, and 404s.

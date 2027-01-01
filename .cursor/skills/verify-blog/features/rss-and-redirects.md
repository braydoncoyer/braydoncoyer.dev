# RSS and redirects

`/rss.xml` lists published posts. Old URLs redirect through `public/_redirects`. Missing paths return `404.html`.

## Sub-features

- `rss-feed` serves `/rss.xml` with published items.
- `redirect-newsletter` sends `/newsletter` to `/`.
- `redirect-legacy-slug` sends truncated or renamed post URLs to the current slug.
- `not-found` returns 404 for an unknown path.

## How to get to it (user POV)

- Open `/rss.xml`.
- Open an old URL such as `/newsletter` or `/blog/gatsbyconf-2021-gatsby-v3-and-the`.
- Open a path that does not exist.

## Driving it with curl

Preconditions:

- Wrangler is healthy at `http://127.0.0.1:8787`.

- **RSS.** Run `curl -s -o /tmp/rss.xml -w "%{http_code} %{content_type}\n" http://127.0.0.1:8787/rss.xml`. Status is `200`. Body contains `<rss` and absolute `https://www.braydoncoyer.dev/blog/<slug>` links with no trailing slash.
- **Newsletter.** Run `curl -sI http://127.0.0.1:8787/newsletter`. Status is `301`. `Location` is `/`.
- **Legacy slug.** Run `curl -sI http://127.0.0.1:8787/blog/gatsbyconf-2021-gatsby-v3-and-the`. Status is `301`. `Location` is `/blog/gatsbyconf-2021-gatsby-v3-and-the-new-gatsby-image`.
- **Trailing slash.** Run `curl -sI http://127.0.0.1:8787/rss.xml/` and `curl -sI http://127.0.0.1:8787/archives/v1/`. Each status is `301`. `Location` is `/rss.xml` and `/archives/v1`.
- **Missing path.** Run `curl -s -o /tmp/missing.html -w "%{http_code}\n" http://127.0.0.1:8787/this-page-does-not-exist`. Status is `404`. Body contains `Page not found`.

## Gotchas

- `public/_redirects` is the source of truth. Astro `redirects` config is unused so the two cannot drift.
- `_redirects` cannot match query strings. `/blog?category=` still hits `/blog`, which now serves the post list.

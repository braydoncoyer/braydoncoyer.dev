# RSS and redirects

`/rss.xml` lists published posts. Old URLs still resolve through Astro redirect pages and `vercel.json`.

## Sub-features

- `rss-feed` serves `/rss.xml` with published items.
- `redirect-newsletter` sends `/newsletter` to `/`.
- `redirect-legacy-slug` sends truncated or renamed post URLs to the current slug.

## How to get to it (user POV)

- Open `/rss.xml`.
- Open an old URL such as `/newsletter` or `/blog/gatsbyconf-2021-gatsby-v3-and-the`.

## Driving it with curl

Preconditions:

- Preview is healthy at `http://127.0.0.1:4321`.

- **RSS.** Run `curl -s -o /dev/null -w "%{http_code} %{content_type}\n" http://127.0.0.1:4321/rss.xml`. Status is `200`. Body contains `<rss`.
- **Newsletter.** Run `curl -s http://127.0.0.1:4321/newsletter`. Body contains `Redirecting to: /`.
- **Legacy slug.** Run `curl -s http://127.0.0.1:4321/blog/gatsbyconf-2021-gatsby-v3-and-the`. Body contains `Redirecting to: /blog/gatsbyconf-2021-gatsby-v3-and-the-new-gatsby-image`.

## Gotchas

- `astro preview` returns 200 for redirect pages. Check the HTML destination, not a 301, unless you are testing Vercel.

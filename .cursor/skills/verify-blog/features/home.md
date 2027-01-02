# Home post list

The home page lists published posts with title, date, and summary, each linking to `/blog/<slug>`.

## Sub-features

- `home-200` returns the home HTML.
- `home-list` includes published post titles and `/blog/<slug>` links.
- `home-drafts` omits draft posts from the list.

## How to get to it (user POV)

- Open `/`.

## Driving it with curl

Preconditions:

- Wrangler is healthy at `http://127.0.0.1:8787`.

- **Open home.** Run `curl -s -o /tmp/home.html -w "%{http_code}\n" http://127.0.0.1:8787/`. Status is `200`. The HTML contains `When an Agent Says It` and `href="/blog/when-an-agent-says-its-done"`.
- **Draft omitted.** `/tmp/home.html` does not contain `href="/blog/gatsbyconf-2021-gatsby-v3-and-the-new-gatsby-image"`.

## Gotchas

- Draft posts still have their own `/blog/<slug>` pages. Absence from the home list is the check, not a 404.

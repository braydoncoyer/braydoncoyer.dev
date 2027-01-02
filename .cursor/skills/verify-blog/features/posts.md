# Post pages

Each pinned post URL returns the article HTML. Local images resolve to `/_astro/` files in `dist/`.

## Sub-features

- `post-url` serves every slug in `fixtures/v4-urls.json`.
- `post-images` uses `/_astro/` sources with `srcset` and `sizes`. The first image is priority. Later images are lazy.
- `post-mdx` renders quote, YouTube, and playground content.

## How to get to it (user POV)

- Open a title on `/`.
- Open `/blog/<slug>` directly.

## Driving it with curl

Preconditions:

- `npm run build` has written `dist/client/`.
- Wrangler is healthy at `http://127.0.0.1:8787`.

- **Contract.** Run `npm run verify`. Exit code is 0 and the summary says `posts 56/56`.
- **Image-heavy post.** Run `curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8787/blog/introducing-blogfolio-v5`. Status is `200`. Built HTML images have `srcset` and `sizes`, `src` values start with `/_astro/`, and those files exist under `dist/client/`. The first image is `loading="eager"` and `fetchpriority="high"`. Later images are `loading="lazy"`.
- **Remote images.** Run `curl -s http://127.0.0.1:8787/blog/my-vscode-toolbox-2020`. Remote `<img>` tags include `loading="lazy"`.
- **Playground post.** Run `curl -s http://127.0.0.1:8787/blog/creating-the-jamstack-logo-with-css`. Body contains `/index.html` and a `<pre>` block.

## Gotchas

- A file at `dist/client/blog/<slug>.html` is not enough if that file is a redirect page. The verifier rejects HTML that contains `Redirecting to:`.

# Blog verification map

This directory is the maintained source for verifying the static blog. Read this index, then the matching feature file.

## Baseline preconditions

- Build with `npm run build`.
- Serve `dist/` with `npx astro preview --host 127.0.0.1 --port 4321`.
- Confirm `curl -sI http://127.0.0.1:4321/` returns 200.
- Do not drive a preview you did not start.

## Features

- [Home post list](./home.md) lists published posts at `/`.
- [Post pages](./posts.md) serve every pinned `/blog/<slug>` URL with article HTML and optimized images.
- [RSS and redirects](./rss-and-redirects.md) covers `/rss.xml` and the carried-over redirects.

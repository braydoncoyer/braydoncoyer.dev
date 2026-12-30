#!/usr/bin/env node
/**
 * Checks the Astro dist/ output against the URL contract pinned from v4.
 * Usage: node scripts/verify-urls.mjs [distDir]
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(new URL("..", import.meta.url).pathname);
const distDir = resolve(process.argv[2] || join(root, "dist"));
const fixture = JSON.parse(
  readFileSync(join(root, "fixtures/v4-urls.json"), "utf8"),
);

const failures = [];
const passes = [];

function pass(msg) {
  passes.push(msg);
}
function fail(msg) {
  failures.push(msg);
}

function htmlPathFor(urlPath) {
  const clean = urlPath.replace(/\/$/, "") || "/";
  if (clean === "/") return join(distDir, "index.html");
  const rel = clean.replace(/^\//, "");
  const asFile = join(distDir, `${rel}.html`);
  const asIndex = join(distDir, rel, "index.html");
  if (existsSync(asFile)) return asFile;
  if (existsSync(asIndex)) return asIndex;
  return asFile;
}

function fileExists(urlPath) {
  const clean = urlPath.replace(/\/$/, "") || "/";
  if (clean === "/") return existsSync(join(distDir, "index.html"));
  const rel = clean.replace(/^\//, "");
  return (
    existsSync(join(distDir, `${rel}.html`)) ||
    existsSync(join(distDir, rel, "index.html")) ||
    existsSync(join(distDir, rel))
  );
}

if (!existsSync(distDir) || !statSync(distDir).isDirectory()) {
  console.error(`dist directory missing: ${distDir}`);
  process.exit(1);
}

if (fileExists(fixture.home)) pass(`home ${fixture.home}`);
else fail(`missing home ${fixture.home}`);

if (fixture.rss) {
  const rssFile = join(distDir, fixture.rss.replace(/^\//, ""));
  if (existsSync(rssFile)) pass(`rss ${fixture.rss}`);
  else fail(`missing rss ${fixture.rss}`);
}

let postsOk = 0;
for (const post of fixture.posts) {
  if (fileExists(post.url)) {
    postsOk += 1;
    const html = readFileSync(htmlPathFor(post.url), "utf8");
    if (html.includes("http-equiv=\"refresh\"") || html.includes("Redirecting to:")) {
      fail(`post ${post.url} is a redirect page, not the article`);
    } else if (!html.includes(post.title) && !html.includes(escapeHtml(post.title))) {
      fail(`post ${post.url} HTML does not contain title ${JSON.stringify(post.title)}`);
    }
  } else {
    fail(`missing post ${post.url}`);
  }
}
if (postsOk === fixture.posts.length) {
  pass(`all ${postsOk} post URLs have HTML`);
} else {
  fail(`${postsOk}/${fixture.posts.length} post URLs have HTML`);
}

const vercelPath = join(root, "vercel.json");
const astroConfigPath = ["astro.config.mjs", "astro.config.ts", "astro.config.js"]
  .map((name) => join(root, name))
  .find((path) => existsSync(path));
const vercel = existsSync(vercelPath)
  ? JSON.parse(readFileSync(vercelPath, "utf8"))
  : { redirects: [] };
const astroConfig = astroConfigPath ? readFileSync(astroConfigPath, "utf8") : "";

function vercelHas(source, destination) {
  return (vercel.redirects || []).some((rule) => {
    const src = rule.source;
    const dest = rule.destination;
    if (src === source && dest === destination) return true;
    if (source === "/blog/:slug/" && (src === "/blog/:slug/" || src === "/blog/:path*/")) {
      return dest === "/blog/:slug" || dest === "/blog/:path*";
    }
    return false;
  });
}

function astroHas(source, destination) {
  if (!astroConfig) return false;
  if (source === "/blog/:slug/" && destination === "/blog/:slug") {
    return astroConfig.includes("`/blog/${slug}/`") && astroConfig.includes("`/blog/${slug}`");
  }
  const escapedSource = source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedDest = destination.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`['"]${escapedSource}['"]\\s*:\\s*['"]${escapedDest}['"]`).test(
    astroConfig,
  );
}

function distRedirectExists(source) {
  if (source.includes(":")) return false;
  const clean = source.replace(/\/$/, "") || "/";
  if (clean === "/") return false;
  const rel = clean.replace(/^\//, "");
  const candidates = [
    join(distDir, `${rel}.html`),
    join(distDir, rel, "index.html"),
    join(distDir, rel),
  ];
  return candidates.some((path) => existsSync(path));
}

let redirectsOk = 0;
const expectedRedirects = fixture.redirects.filter((rule) => !rule.dropped);
for (const rule of expectedRedirects) {
  const destination = rule.implementedDestination || rule.destination;
  const inVercel = vercelHas(rule.source, destination);
  const inAstro = astroHas(rule.source, destination);
  const inDist = distRedirectExists(rule.source);
  if (inVercel || inAstro || inDist) {
    redirectsOk += 1;
    pass(`redirect ${rule.source} -> ${destination}`);
  } else {
    fail(`missing redirect ${rule.source} -> ${destination}`);
  }
}

const builtPosts = [];
const blogDir = join(distDir, "blog");
if (existsSync(blogDir)) {
  for (const name of readdirSync(blogDir)) {
    if (name.endsWith(".html")) builtPosts.push(name.replace(/\.html$/, ""));
    else if (statSync(join(blogDir, name)).isDirectory()) builtPosts.push(name);
  }
}
const expected = new Set(fixture.posts.map((post) => post.slug));
const redirectSlugs = new Set(
  fixture.redirects
    .filter((rule) => rule.source.startsWith("/blog/") && !rule.source.includes(":"))
    .map((rule) => rule.source.replace(/^\/blog\//, "")),
);
const extra = builtPosts.filter(
  (slug) => !expected.has(slug) && slug !== "category" && !redirectSlugs.has(slug),
);
if (extra.length) fail(`unexpected post files: ${extra.join(", ")}`);
else pass("no unexpected post HTML files");

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

console.log(`verify-urls: ${passes.length} passed, ${failures.length} failed`);
for (const msg of passes) console.log(`  PASS  ${msg}`);
for (const msg of failures) console.log(`  FAIL  ${msg}`);
console.log(
  `posts ${postsOk}/${fixture.posts.length}  redirects ${redirectsOk}/${expectedRedirects.length}`,
);

if (failures.length) process.exit(1);

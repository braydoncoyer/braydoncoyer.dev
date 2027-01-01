#!/usr/bin/env node
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(new URL("..", import.meta.url).pathname);
const distDir = resolve(
  process.argv[2] ||
    (existsSync(join(root, "dist/client/index.html"))
      ? join(root, "dist/client")
      : join(root, "dist")),
);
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

function parseRedirects(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [source, destination, code] = line.split(/\s+/);
      return { source, destination, code };
    });
}

function redirectsHas(rules, source, destination) {
  return rules.some((rule) => {
    if (rule.source === source && rule.destination === destination) return true;
    if (
      source === "/blog/:slug/" &&
      rule.source === "/blog/:slug/" &&
      rule.destination === "/blog/:slug"
    ) {
      return true;
    }
    return false;
  });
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

if (existsSync(join(distDir, "404.html"))) pass("404.html");
else fail("missing 404.html");

for (const path of ["/blog", "/projects", "/speaking"]) {
  if (fileExists(path) && existsSync(htmlPathFor(path))) pass(`page ${path}`);
  else fail(`missing page ${path}`);
}

const llmsPath = join(distDir, "llms.txt");
if (existsSync(llmsPath)) pass("llms.txt");
else fail("missing llms.txt");

let postsOk = 0;
for (const post of fixture.posts) {
  if (fileExists(post.url)) {
    postsOk += 1;
    const html = readFileSync(htmlPathFor(post.url), "utf8");
    // Titles are pinned with straight apostrophes. The site may typeset them.
    const titles = [post.title, post.title.replaceAll("'", "’")];
    if (html.includes("http-equiv=\"refresh\"") || html.includes("Redirecting to:")) {
      fail(`post ${post.url} is a redirect page, not the article`);
    } else if (!titles.some((title) => html.includes(title) || html.includes(escapeHtml(title)))) {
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

const publicRedirectsPath = join(root, "public/_redirects");
const distRedirectsPath = join(distDir, "_redirects");
if (!existsSync(publicRedirectsPath)) fail("missing public/_redirects");
else pass("public/_redirects present");
if (!existsSync(distRedirectsPath)) fail("missing dist/_redirects");
else pass("dist/_redirects present");

const publicRules = existsSync(publicRedirectsPath)
  ? parseRedirects(readFileSync(publicRedirectsPath, "utf8"))
  : [];
const distRules = existsSync(distRedirectsPath)
  ? parseRedirects(readFileSync(distRedirectsPath, "utf8"))
  : [];

if (
  existsSync(publicRedirectsPath) &&
  existsSync(distRedirectsPath) &&
  readFileSync(publicRedirectsPath, "utf8") === readFileSync(distRedirectsPath, "utf8")
) {
  pass("dist/_redirects matches public/_redirects");
} else if (existsSync(publicRedirectsPath) && existsSync(distRedirectsPath)) {
  fail("dist/_redirects does not match public/_redirects");
}

let redirectsOk = 0;
const expectedRedirects = fixture.redirects.filter((rule) => !rule.dropped);
for (const rule of expectedRedirects) {
  const destination = rule.implementedDestination || rule.destination;
  const source = rule.kind === "query" ? "/blog" : rule.source;
  const inPublic = redirectsHas(publicRules, source, destination);
  const inDist = redirectsHas(distRules, source, destination);
  if (inPublic && inDist) {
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
const extra = builtPosts.filter((slug) => !expected.has(slug) && slug !== "category");
if (extra.length) fail(`unexpected post files: ${extra.join(", ")}`);
else pass("no unexpected post HTML files");

const headersPath = join(distDir, "_headers");
if (!existsSync(headersPath)) fail("missing dist/_headers");
else if (
  !readFileSync(headersPath, "utf8").includes(
    "Cache-Control: public, max-age=31536000, immutable",
  )
) {
  fail("dist/_headers does not set immutable cache for /_astro/*");
} else pass("dist/_headers caches /_astro/*");

const rssXml = existsSync(join(distDir, "rss.xml"))
  ? readFileSync(join(distDir, "rss.xml"), "utf8")
  : "";
const rssPostLinks = [...rssXml.matchAll(/<link>(https:\/\/www\.braydoncoyer\.dev\/blog\/[^<]+)<\/link>/g)].map(
  (match) => match[1],
);
if (!rssPostLinks.length) fail("rss has no absolute post links");
else if (rssPostLinks.some((link) => link.endsWith("/"))) {
  fail("rss post links have trailing slashes");
} else pass(`rss ${rssPostLinks.length} absolute post links without trailing slashes`);

const samplePost = join(distDir, "blog/introducing-blogfolio-v5.html");
if (existsSync(samplePost)) {
  const html = readFileSync(samplePost, "utf8");
  const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
  if (!imgs.length) fail("introducing-blogfolio-v5 has no images");
  else if (imgs.some((img) => !img.includes("srcset=") || !img.includes("sizes="))) {
    fail("introducing-blogfolio-v5 images missing srcset or sizes");
  } else pass("introducing-blogfolio-v5 images have srcset and sizes");
  if (!imgs[0].includes('loading="eager"') || !imgs[0].includes('fetchpriority="high"')) {
    fail("introducing-blogfolio-v5 first image is not priority");
  } else pass("introducing-blogfolio-v5 first image is priority");
  if (imgs.slice(1).some((img) => !img.includes('loading="lazy"'))) {
    fail("introducing-blogfolio-v5 later images are not lazy");
  } else pass("introducing-blogfolio-v5 later images are lazy");
}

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

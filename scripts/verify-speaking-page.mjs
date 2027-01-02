#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(new URL("..", import.meta.url).pathname);
const url = process.argv.find((arg) => arg.startsWith("http")) || "http://127.0.0.1:8787/";
const origin = new URL(url).origin;
const failures = [];

function fail(msg) {
  failures.push(msg);
  console.log(`FAIL  ${msg}`);
}
function pass(msg) {
  console.log(`PASS  ${msg}`);
}

function decode(value) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

function v4Source() {
  for (const ref of ["origin/v4:app/speaking/page.tsx", "v4:app/speaking/page.tsx"]) {
    try {
      return execFileSync("git", ["show", ref], {
        cwd: root,
        encoding: "utf8",
      });
    } catch {
      // CI checkouts may not have the v4 branch locally.
    }
  }
  return null;
}

function parseV4(source) {
  const talksBlock = source.match(
    /const talksAndPresentations: Talk\[] = \[([\s\S]*?)\];/,
  )?.[1];
  if (!talksBlock) throw new Error("could not parse v4 talksAndPresentations");
  const talks = [];
  const talkChunks = talksBlock.split(/\n  \{/).slice(1);
  for (const chunk of talkChunks) {
    const title = chunk.match(/title:\s*"([^"]+)"|title:\s*\n\s*"([^"]+)"/);
    const event = chunk.match(/event:\s*"([^"]+)"/);
    const url = chunk.match(/url:\s*"([^"]+)"/);
    const description = chunk.match(
      /description:\s*"([^"]+)"|description:\s*\n\s*"([^"]+)"/,
    );
    const events = [...chunk.matchAll(/\{ event: "([^"]+)", url: "([^"]+)" \}/g)].map(
      (match) => ({ venue: match[1], href: match[2] }),
    );
    talks.push({
      section: "Talks && Presentations",
      title: (title?.[1] || title?.[2] || "").trim(),
      venue: event?.[1] || "",
      href: url?.[1] || null,
      description: (description?.[1] || description?.[2] || "").trim(),
      appearances: events,
    });
  }

  const videos = [
    ...source.matchAll(
      /<VideoCard\s+title="([^"]+)"\s+subtitle="([^"]+)"\s+url="([^"]+)"/g,
    ),
  ].map((match) => ({
    section: "Videos && Podcasts",
    title: match[1],
    venue: match[2],
    href: match[3],
    description: "",
    appearances: [],
  }));

  return [...talks, ...videos];
}

function normalize(value) {
  return value.trim().replace(/\s+/g, " ");
}

function distinctDescription(entry) {
  const description = normalize(entry.description || "");
  if (!description) return "";
  if (description === normalize(entry.title)) return "";
  return description;
}

const fixture = JSON.parse(readFileSync(resolve(root, "fixtures/v4-speaking.json"), "utf8"));
const v4 = v4Source();
const expected = (v4 ? parseV4(v4) : fixture).map((entry) => {
  const saved = fixture.find((item) => item.title === entry.title);
  return {
    ...entry,
    description: (entry.description || saved?.description || "").trim(),
  };
});
const speakingUrl = `${origin}/speaking`;
const homeHtml = await fetch(`${origin}/`).then((res) => res.text());
const speakingResponse = await fetch(speakingUrl);
const speakingHtml = await speakingResponse.text();
if (speakingResponse.status !== 200) fail(`/speaking status ${speakingResponse.status}`);
else pass("/speaking returns 200");

const rows = [...speakingHtml.matchAll(/<li\b[^>]*data-speaking-row[\s\S]*?<\/li>/g)].map(
  (match) => decode(match[0]),
);

console.log("");
console.log(
  [
    "status".padEnd(8),
    "title".padEnd(62),
    "venue".padEnd(36),
    "href",
  ].join("  "),
);

const seenTitles = [];
for (const entry of expected) {
  const hrefs = entry.appearances.length
    ? entry.appearances.map((item) => item.href)
    : entry.href
      ? [entry.href]
      : [];
  const venues = entry.appearances.length
    ? entry.appearances.map((item) => item.venue)
    : [entry.venue];
  const row = rows.find((html) => html.includes(entry.title));
  const titleOk = Boolean(row);
  const decoded = decode(speakingHtml);
  const venueOk = venues.every((venue) => speakingHtml.includes(venue) || decoded.includes(venue));
  const hrefOk = hrefs.every((href) => speakingHtml.includes(href) || speakingHtml.includes(href.replace(/&/g, "&amp;")));
  const noLinkOk = entry.href || entry.appearances.length ? true : row ? !/<a\b/.test(row) : false;
  const ok = titleOk && venueOk && hrefOk && noLinkOk;
  const status = ok ? "ok" : "MISSING";
  if (!ok) {
    fail(
      `${entry.title} title=${titleOk} venue=${venueOk} href=${hrefOk} nolink=${noLinkOk}`,
    );
  }
  seenTitles.push(entry.title);
  console.log(
    [
      status.padEnd(8),
      entry.title.slice(0, 62).padEnd(62),
      entry.venue.slice(0, 36).padEnd(36),
      hrefs.join(" | ") || "(none)",
    ].join("  "),
  );
}

const extra = rows.filter((html) => !seenTitles.some((title) => html.includes(title)));
if (extra.length) fail(`extra speaking rows: ${extra.length}`);
else pass(`no extra rows beyond ${expected.length} v4 entries`);
if (rows.length !== expected.length) {
  fail(`speaking row count ${rows.length}, expected ${expected.length}`);
} else pass(`speaking page has ${rows.length} rows`);

if (!homeHtml.includes('href="/speaking"')) fail('homepage missing href="/speaking"');
else pass('homepage see all points to /speaking');

const sitemapResponse = await fetch(`${origin}/sitemap.xml`);
const sitemap = await sitemapResponse.text();
if (sitemapResponse.status !== 200) fail(`sitemap status ${sitemapResponse.status}`);
else if (!sitemap.includes("https://www.braydoncoyer.dev/speaking")) {
  fail("sitemap missing /speaking");
} else pass("sitemap includes /speaking");

const distSitemap = resolve(root, "dist/client/sitemap.xml");
if (existsSync(distSitemap) && !readFileSync(distSitemap, "utf8").includes("/speaking")) {
  fail("built sitemap.xml missing /speaking");
}

if (!speakingHtml.includes("<title>Speaking</title>")) fail("speaking title tag missing");
else pass("speaking title is Speaking");
if (!speakingHtml.includes('rel="canonical" href="https://www.braydoncoyer.dev/speaking"')) {
  fail("speaking canonical missing");
} else pass("speaking canonical is https://www.braydoncoyer.dev/speaking");
if (!speakingHtml.includes('property="og:title"')) fail("speaking og:title missing");
else pass("speaking has og:title");
if (!speakingHtml.includes('name="description"')) fail("speaking description missing");
else pass("speaking has description");

const metaDescription =
  speakingHtml.match(/<meta name="description" content="([^"]*)"/)?.[1] || "";
const ogDescription =
  speakingHtml.match(/<meta property="og:description" content="([^"]*)"/)?.[1] || "";
if (/bios|headshots/i.test(metaDescription) || /bios|headshots/i.test(ogDescription)) {
  fail("speaking meta description still claims bios or headshots");
} else if (!metaDescription || !ogDescription) {
  fail("speaking meta or og description missing");
} else pass("speaking meta description has no bios or headshots claim");

const chrome = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";
const browser = await chromium.launch({ executablePath: chrome, headless: true });
const distinct = expected.filter((entry) => distinctDescription(entry));
for (const width of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width, height: 1100 } });
  await page.goto(speakingUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  for (const entry of distinct) {
    const summary = page.locator("[data-speaking-summary]").filter({ hasText: distinctDescription(entry) });
    const count = await summary.count();
    const visible = count === 1 && (await summary.first().isVisible());
    if (!visible) {
      fail(`${width}px description not visible: ${entry.title}`);
    }
  }
  const visibleSummaries = page.locator("[data-speaking-summary]");
  const visibleCount = await visibleSummaries.count();
  const missing = distinct.filter((entry) =>
    failures.some((msg) => msg === `${width}px description not visible: ${entry.title}`),
  );
  if (visibleCount !== distinct.length) {
    fail(`${width}px speaking summaries ${visibleCount}, expected ${distinct.length}`);
  } else if (missing.length) {
    fail(`${width}px missing ${missing.length} visible speaking descriptions`);
  } else {
    pass(`${width}px shows ${visibleCount} visible speaking descriptions`);
  }

  const repeated = [];
  for (let i = 0; i < visibleCount; i++) {
    const summary = visibleSummaries.nth(i);
    if (!(await summary.isVisible())) continue;
    const text = normalize(await summary.innerText());
    const row = summary.locator("xpath=ancestor::*[@data-speaking-row][1]");
    const title = normalize(await row.locator("[data-speaking-title]").innerText());
    if (text === title) repeated.push(title);
  }
  if (repeated.length) fail(`${width}px description repeats its title: ${repeated.join("; ")}`);
  else pass(`${width}px no visible description equals its title`);

  const gaps = await page.$$eval("[data-speaking-row]", (items) =>
    items.map((row, index) => {
      const title = row.querySelector("[data-speaking-title]");
      const summary = row.querySelector("[data-speaking-summary]");
      const next = items[index + 1]?.querySelector("[data-speaking-title]");
      if (!title || !summary || !next) return null;
      const titleBox = title.getBoundingClientRect();
      const summaryBox = summary.getBoundingClientRect();
      const nextBox = next.getBoundingClientRect();
      const venue = row.querySelector(".type-meta");
      const venueBox = venue?.getBoundingClientRect();
      const blockBottom = Math.max(titleBox.bottom, venueBox?.bottom ?? titleBox.bottom);
      return {
        title: title.textContent.trim(),
        own: summaryBox.top - blockBottom,
        next: nextBox.top - summaryBox.bottom,
      };
    }).filter(Boolean),
  );
  let tight = true;
  for (const gap of gaps) {
    console.log(
      `NOTE  ${width}px ${gap.title}: title-to-description ${gap.own.toFixed(1)}px, description-to-next ${gap.next.toFixed(1)}px`,
    );
    if (!(gap.own < gap.next)) {
      tight = false;
      fail(
        `${width}px ${gap.title} title-to-description ${gap.own.toFixed(1)}px is not smaller than description-to-next ${gap.next.toFixed(1)}px`,
      );
    }
  }
  if (tight && gaps.length) pass(`${width}px each description sits closer to its own title than to the next title`);
  await page.close();
}
await browser.close();

if (failures.length) {
  console.error(`verify-speaking-page: ${failures.length} failed`);
  process.exit(1);
}
console.log("verify-speaking-page: ok");

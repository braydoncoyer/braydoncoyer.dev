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
  const pageText = decode(speakingHtml).replace(/'/g, "’");
  const row = rows.find((html) => html.replace(/'/g, "’").includes(entry.title.replace(/'/g, "’")));
  const titleOk = Boolean(row);
  const decoded = decode(speakingHtml);
  const venueOk = venues.every((venue) => speakingHtml.includes(venue) || decoded.includes(venue) || pageText.includes(venue.replace(/'/g, "’")));
  const hrefOk = hrefs.every((href) => {
    const clean = href.replace(/([?&])si=[^&]+&?/, "$1").replace(/[?&]$/, "").replace("?&", "?");
    return [href, clean, href.replace(/&/g, "&amp;"), clean.replace(/&/g, "&amp;")].some(
      (candidate) => speakingHtml.includes(candidate),
    );
  });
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

const extra = rows.filter(
  (html) => !seenTitles.some((title) => html.replace(/'/g, "’").includes(title.replace(/'/g, "’"))),
);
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
    const summary = page.locator("[data-speaking-summary]").filter({ hasText: distinctDescription(entry).replace(/'/g, "’") });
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

  const expectedGroups = [
    {
      section: "talks",
      years: ["2026", "2024", "2023", "undated"],
      titles: [
        ["Behind the Scenes of Tailwind CSS"],
        [
          "What’s New in Tailwind CSS v4?",
          "The Power of a Second Brain in a Developer’s Workflow",
          "Choosing Blog Topics and Boosting Content with SEO",
        ],
        [
          "The Nest Big Thing in CSS: An Introduction to Native Class Nesting",
          "FullStack <development /> Chat",
        ],
        [
          "Reactivity Without the Headache - An Introduction to Angular Signals",
          "Application Confidence - An Introduction to Testing React",
          "Live Link Previews with Next.js",
        ],
      ],
    },
    {
      section: "videos",
      years: ["2026", "2025", "2023"],
      titles: [
        ["How AI Changed My Workflow as a Frontend Engineer"],
        ["Build a Devious Web Video Player in 4 Hours"],
        ["Homeless to Software Developer! TailwindCSS Usage and Best Practices!"],
      ],
    },
  ];

  const grouping = await page.$$eval("[data-speaking-section]", (sections) =>
    sections.map((section) => ({
      section: section.getAttribute("data-speaking-section"),
      count: section.querySelector("[data-speaking-count]")?.textContent?.trim() || "",
      groups: [...section.querySelectorAll("[data-speaking-year-group]")].map((group) => {
        const label = group.querySelector("[data-speaking-year]");
        const titles = [...group.querySelectorAll("[data-speaking-title]")].map((title) =>
          title.textContent.trim(),
        );
        const labelBox = label?.getBoundingClientRect();
        const firstTitle = group.querySelector("[data-speaking-title]")?.getBoundingClientRect();
        return {
          year: group.getAttribute("data-year"),
          labels: group.querySelectorAll("[data-speaking-year]").length,
          labelText: label?.textContent?.trim() || "",
          titles,
          labelTop: labelBox?.top ?? null,
          labelBottom: labelBox?.bottom ?? null,
          titleTop: firstTitle?.top ?? null,
        };
      }),
    })),
  );

  if (grouping.length !== expectedGroups.length) {
    fail(`${width}px speaking sections ${grouping.length}, expected ${expectedGroups.length}`);
  }
  for (const expected of expectedGroups) {
    const section = grouping.find((item) => item.section === expected.section);
    if (!section) {
      fail(`${width}px missing ${expected.section} section`);
      continue;
    }
    const expectedCount = String(expected.titles.flat().length);
    if (section.count !== expectedCount) {
      fail(`${width}px ${expected.section} count ${section.count}, expected ${expectedCount}`);
    } else pass(`${width}px ${expected.section} count is ${expectedCount}`);

    const years = section.groups.map((group) => group.year);
    if (years.join(",") !== expected.years.join(",")) {
      fail(`${width}px ${expected.section} year order ${years.join(", ")}, expected ${expected.years.join(", ")}`);
    } else pass(`${width}px ${expected.section} years ${years.join(", ")}`);

    expected.years.forEach((year, index) => {
      const group = section.groups[index];
      if (!group) {
        fail(`${width}px ${expected.section} missing ${year} group`);
        return;
      }
      if (group.labels !== 1) {
        fail(`${width}px ${expected.section} ${year} has ${group.labels} year labels`);
      } else if (group.labelText !== year) {
        fail(`${width}px ${expected.section} ${year} label is ${group.labelText}`);
      }
      if (group.titles.join("|") !== expected.titles[index].join("|")) {
        fail(
          `${width}px ${expected.section} ${year} titles ${group.titles.join(" | ")}, expected ${expected.titles[index].join(" | ")}`,
        );
      }
      if (width === 1440 && year !== "undated") {
        const delta = Math.abs((group.labelTop ?? 0) - (group.titleTop ?? 0));
        console.log(
          `NOTE  1440px ${expected.section} ${year}: year top ${group.labelTop?.toFixed(1)}, title top ${group.titleTop?.toFixed(1)}, delta ${delta.toFixed(1)}px`,
        );
        if (delta > 2) {
          fail(`1440px ${expected.section} ${year} year top is ${delta.toFixed(1)}px from the first title`);
        }
      }
      if (width === 390) {
        const gap = (group.titleTop ?? 0) - (group.labelBottom ?? 0);
        console.log(
          `NOTE  390px ${expected.section} ${year}: label-to-title ${gap.toFixed(1)}px`,
        );
        if (!(group.labelBottom != null && group.titleTop != null && group.labelBottom <= group.titleTop)) {
          fail(`390px ${expected.section} ${year} label is not above its group`);
        }
      }
    });
    const labelCount = section.groups.reduce((sum, group) => sum + group.labels, 0);
    if (labelCount === section.groups.length && section.groups.length === expected.years.length) {
      pass(`${width}px ${expected.section} has one year label per group`);
    }
    if (
      section.groups.every(
        (group, index) => group.titles.join("|") === expected.titles[index].join("|"),
      )
    ) {
      pass(`${width}px ${expected.section} grouping order matches the year rail`);
    }
  }
  if (width === 1440) {
    const misaligned = grouping.flatMap((section) =>
      section.groups.filter((group) => {
        if (group.year === "undated") return false;
        return Math.abs((group.labelTop ?? 0) - (group.titleTop ?? 0)) > 2;
      }),
    );
    if (!misaligned.length) pass("1440px each year top matches its group's first title");
  }
  if (width === 390) {
    const misplaced = grouping.flatMap((section) =>
      section.groups.filter(
        (group) =>
          !(group.labelBottom != null && group.titleTop != null && group.labelBottom <= group.titleTop),
      ),
    );
    if (!misplaced.length) pass("390px each year label sits above its group");
  }

  await page.close();
}

async function tapCheck(path, width, label) {
  const context = await browser.newContext({
    viewport: { width, height: 1100 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(`${origin}${path}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const targets = await page.evaluate(() => {
    const previewRows = [...document.querySelectorAll("[data-preview-row][aria-controls]")];
    const silentRows = [...document.querySelectorAll("[data-speaking-title][data-preview-row]:not([aria-controls])")];
    return [
      ...previewRows.map((el, index) => ({
        kind: "preview",
        index,
        title: (el.textContent || "").trim().replace(/\s+/g, " "),
      })),
      ...silentRows.map((el, index) => ({
        kind: "silent",
        index,
        title: (el.textContent || "").trim().replace(/\s+/g, " "),
      })),
    ];
  });
  let checked = 0;
  let previewCount = 0;
  let silentCount = 0;
  for (const target of targets) {
    await page.goto(`${origin}${path}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const locator =
      target.kind === "preview"
        ? page.locator("[data-preview-row][aria-controls]").nth(target.index)
        : page.locator("[data-speaking-title][data-preview-row]:not([aria-controls])").nth(target.index);
    await locator.scrollIntoViewIfNeeded();
    await locator.tap({ force: true });
    await page.waitForTimeout(200);
    const metrics = await page.evaluate(({ kind, index }) => {
      const el =
        kind === "preview"
          ? document.querySelectorAll("[data-preview-row][aria-controls]")[index]
          : document.querySelectorAll("[data-speaking-title][data-preview-row]:not([aria-controls])")[index];
      const panelId = el?.getAttribute("aria-controls");
      const panel = panelId ? document.getElementById(panelId) : null;
      const img = panel?.querySelector("img");
      const column = document.querySelector("main");
      const columnBox = column.getBoundingClientRect();
      const panelBox = panel && !panel.hidden ? panel.getBoundingClientRect() : null;
      const imgBox = img && panel && !panel.hidden ? img.getBoundingClientRect() : null;
      const summary = panel?.querySelector(".writing-touch-summary");
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        innerWidth: window.innerWidth,
        expanded: el?.getAttribute("aria-expanded") || null,
        panelRight: panelBox?.right ?? null,
        panelWidth: panelBox?.width ?? null,
        imgWidth: imgBox?.width ?? null,
        columnRight: columnBox.right,
        columnWidth: columnBox.width,
        summaryWhiteSpace: summary ? getComputedStyle(summary).whiteSpace : null,
        coverRatio: (() => {
          const cover = panel?.querySelector(".writing-touch-cover");
          if (!cover || panel.hidden) return null;
          const box = cover.getBoundingClientRect();
          return box.height ? box.width / box.height : null;
        })(),
      };
    }, target);
    checked++;
    if (target.kind === "preview") previewCount++;
    else silentCount++;
    const where = `${width}px ${label} ${target.title}`;
    if (metrics.scrollWidth > metrics.innerWidth) {
      fail(`${where} scrollWidth ${metrics.scrollWidth} > innerWidth ${metrics.innerWidth}`);
    }
    if (metrics.scrollWidth > metrics.clientWidth) {
      fail(`${where} scrollWidth ${metrics.scrollWidth} > clientWidth ${metrics.clientWidth}`);
    }
    if (metrics.scrollWidth > width) {
      fail(`${where} scrollWidth ${metrics.scrollWidth} > viewport ${width}`);
    }
    if (target.kind === "preview") {
      if (metrics.expanded !== "true") fail(`${where} tap did not expand the panel`);
      if (metrics.panelRight == null) fail(`${where} expanded panel missing`);
      else if (metrics.panelRight > metrics.columnRight + 1) {
        fail(`${where} panel right ${metrics.panelRight.toFixed(1)} > column right ${metrics.columnRight.toFixed(1)}`);
      }
      if (metrics.imgWidth != null && metrics.imgWidth > metrics.columnWidth + 1) {
        fail(`${where} image width ${metrics.imgWidth.toFixed(1)} > column width ${metrics.columnWidth.toFixed(1)}`);
      }
      if (metrics.panelWidth != null && metrics.panelWidth > metrics.columnWidth + 1) {
        fail(`${where} panel width ${metrics.panelWidth.toFixed(1)} > column width ${metrics.columnWidth.toFixed(1)}`);
      }
      if (metrics.coverRatio != null && Math.abs(metrics.coverRatio - 16 / 9) > 0.05) {
        fail(`${where} cover aspect ${metrics.coverRatio.toFixed(3)} is not 16:9`);
      }
      console.log(
        `NOTE  ${where}: scroll ${metrics.scrollWidth}/${metrics.clientWidth} inner ${metrics.innerWidth}, panel ${metrics.panelWidth?.toFixed(1)} / column ${metrics.columnWidth.toFixed(1)}, image ${metrics.imgWidth?.toFixed(1) ?? "none"}`,
      );
    } else {
      if (metrics.expanded === "true") fail(`${where} no-recording tap expanded a panel`);
      console.log(
        `NOTE  ${where}: no-recording scroll ${metrics.scrollWidth}/${metrics.clientWidth} inner ${metrics.innerWidth}`,
      );
    }
  }
  if (!previewCount) fail(`${width}px ${label} found no preview rows to tap`);
  if (path === "/speaking" && !silentCount) fail(`${width}px ${label} found no no-recording row to tap`);
  if (path === "/" && previewCount < 5) fail(`${width}px ${label} tapped ${previewCount} homepage preview rows`);
  if (!checked) fail(`${width}px ${label} found no rows to tap`);
  else if (!failures.some((msg) => msg.startsWith(`${width}px ${label} `))) {
    pass(`${width}px ${label} tap panels stay inside the content column`);
  }
  await context.close();
}

for (const width of [390, 834]) {
  await tapCheck("/speaking", width, "speaking");
  await tapCheck("/", width, "homepage writing and speaking");
}

async function rowFillCheck(width) {
  const context = await browser.newContext({
    viewport: { width, height: 1100 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(`${origin}/speaking`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const rows = page.locator("[data-speaking-row]");
  const count = await rows.count();
  if (!count) fail(`${width}px speaking found no rows for the column width check`);
  for (let i = 0; i < count; i++) {
    await page.goto(`${origin}/speaking`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const row = page.locator("[data-speaking-row]").nth(i);
    const title = ((await row.locator("[data-speaking-title]").innerText()) || "").trim().replace(/\s+/g, " ");
    const metrics = await row.evaluate((el) => {
      const column = document.querySelector("main");
      const rowBox = el.getBoundingClientRect();
      const columnBox = column.getBoundingClientRect();
      const titleEl = el.querySelector("[data-speaking-title]");
      const titleBox = titleEl.getBoundingClientRect();
      return {
        rowWidth: rowBox.width,
        columnWidth: columnBox.width,
        columnRight: columnBox.right,
        titleTop: titleBox.top,
        titleHeight: titleBox.height,
        hasPreview: Boolean(el.querySelector("[data-preview-row][aria-controls]")),
      };
    });
    const where = `${width}px speaking ${title}`;
    if (Math.abs(metrics.rowWidth - metrics.columnWidth) > 1) {
      fail(`${where} row width ${metrics.rowWidth.toFixed(1)} != column width ${metrics.columnWidth.toFixed(1)}`);
    } else {
      console.log(
        `NOTE  ${where}: row ${metrics.rowWidth.toFixed(1)} / column ${metrics.columnWidth.toFixed(1)}`,
      );
    }
    await row.scrollIntoViewIfNeeded();
    const titleBox = await row.locator("[data-speaking-title]").boundingBox();
    const columnRight = await row.evaluate((el) => {
      return document.querySelector("main").getBoundingClientRect().right;
    });
    await page.touchscreen.tap(columnRight - 8, titleBox.y + titleBox.height / 2);
    await page.waitForTimeout(200);
    const expanded = await row.evaluate((el) =>
      [...el.querySelectorAll("[data-preview-row][aria-controls]")].some(
        (item) => item.getAttribute("aria-expanded") === "true",
      ),
    );
    if (metrics.hasPreview && !expanded) fail(`${where} right-edge tap did not expand the row`);
    if (!metrics.hasPreview && expanded) fail(`${where} right-edge tap expanded a no-recording row`);
  }
  if (!failures.some((msg) => msg.startsWith(`${width}px speaking `) && (msg.includes("row width") || msg.includes("right-edge")))) {
    pass(`${width}px speaking rows fill the content column and a right-edge tap expands preview rows`);
  }
  await context.close();
}

for (const width of [390, 500, 639]) {
  await rowFillCheck(width);
}

{
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const page = await desktop.newPage();
  await page.goto(`${origin}/speaking`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const title = page.locator("[data-speaking-title]", { hasText: "Behind the Scenes of Tailwind CSS" }).first();
  await title.hover();
  await page.waitForTimeout(200);
  const cardOpen = await page.locator("[data-writing-card]").getAttribute("data-open");
  if (cardOpen !== "true") fail("hovering Behind the Scenes of Tailwind CSS did not open the card");
  else pass("hovering Behind the Scenes of Tailwind CSS opens the card");
  const titleHref = await title.getAttribute("href");
  const newestHref = await page.locator("[data-speaking-venue]", { hasText: "React Miami 2026" }).getAttribute("href");
  if (!titleHref || titleHref !== newestHref) {
    fail(`Behind the Scenes title href ${titleHref} does not match React Miami 2026 ${newestHref}`);
  } else pass("Behind the Scenes title links to React Miami 2026");
  await desktop.close();

  const touch = await browser.newContext({
    viewport: { width: 390, height: 1100 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const touchPage = await touch.newPage();
  await touchPage.goto(`${origin}/speaking`, { waitUntil: "networkidle" });
  await touchPage.evaluate(() => document.fonts.ready);
  const touchTitle = touchPage.locator("[data-speaking-title]", { hasText: "Behind the Scenes of Tailwind CSS" }).first();
  await touchTitle.scrollIntoViewIfNeeded();
  await touchTitle.tap({ force: true });
  await touchPage.waitForTimeout(200);
  const expanded = await touchTitle.getAttribute("aria-expanded");
  const panelHidden = await touchPage.evaluate(() => {
    const title = [...document.querySelectorAll("[data-speaking-title]")].find((el) =>
      (el.textContent || "").includes("Behind the Scenes of Tailwind CSS"),
    );
    const panel = document.getElementById(title?.getAttribute("aria-controls") || "");
    return !panel || panel.hidden;
  });
  if (expanded !== "true" || panelHidden) fail("first tap on Behind the Scenes of Tailwind CSS did not expand the title");
  else pass("first tap on Behind the Scenes of Tailwind CSS expands the title");
  await touch.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 390, height: 1100 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(`${origin}/speaking`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const rows = page.locator("[data-speaking-row]");
  const count = await rows.count();
  let checked = 0;
  for (let i = 0; i < count; i++) {
    await page.goto(`${origin}/speaking`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const row = page.locator("[data-speaking-row]").nth(i);
    const preview = row.locator("[data-preview-row][aria-controls]").first();
    if (!(await preview.count())) continue;
    const title = ((await row.locator("[data-speaking-title]").innerText()) || "").trim().replace(/\s+/g, " ");
    await preview.scrollIntoViewIfNeeded();
    await preview.tap({ force: true });
    await page.waitForTimeout(200);
    const dupes = await row.evaluate((el) => {
      const visible = (node) => {
        if (!(node instanceof HTMLElement) || node.hidden || node.closest("[hidden]")) return false;
        const style = getComputedStyle(node);
        return style.display !== "none" && style.visibility !== "hidden";
      };
      const panel = el.querySelector(".writing-touch:not([hidden])");
      const summary = panel?.querySelector(".writing-touch-summary");
      const description = el.querySelector("[data-speaking-summary]");
      const descriptionText = description && visible(description)
        ? (description.textContent || "").trim().replace(/\s+/g, " ")
        : "";
      const repeats = [];
      if (summary && visible(summary)) repeats.push("panel summary is visible");
      if (descriptionText) {
        const hits = [...el.querySelectorAll("p, span, a")].filter((node) => {
          if (!visible(node)) return false;
          return (node.textContent || "").trim().replace(/\s+/g, " ") === descriptionText;
        });
        if (hits.length !== 1) repeats.push(`description appears ${hits.length} times`);
      }
      return repeats;
    });
    checked++;
    if (dupes.length) fail(`390px speaking ${title} repeats visible text: ${dupes.join("; ")}`);
    else console.log(`NOTE  390px speaking ${title}: expanded row has no repeated visible text`);
  }
  if (!checked) fail("390px speaking found no preview rows for the duplicate text check");
  else if (!failures.some((msg) => msg.includes("repeats visible text"))) {
    pass("390px speaking expanded rows do not repeat visible text");
  }
  await context.close();

  const home = await browser.newContext({
    viewport: { width: 390, height: 1100 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const homePage = await home.newPage();
  await homePage.goto(`${origin}/`, { waitUntil: "networkidle" });
  const homeRow = homePage.locator("[data-preview-row]", { hasText: "Second Brain" }).first();
  await homeRow.tap({ force: true });
  await homePage.waitForTimeout(200);
  const homeSummary = await homePage.evaluate(() => {
    const panel = document.querySelector(".writing-touch:not([hidden])");
    const summary = panel?.querySelector(".writing-touch-summary");
    return summary && !panel.hidden ? (summary.textContent || "").trim() : "";
  });
  if (!homeSummary) fail("homepage tap panel lost its summary");
  else pass("homepage tap panel still shows its summary");
  await home.close();
}

{
  const catalog = await import("../src/data/talks.ts");
  const catalogTalks = [...catalog.talksAndPresentations, ...catalog.videosAndPodcasts];
  if (catalog.homeTalks.length !== 4) fail(`homepage talks length ${catalog.homeTalks.length}, expected 4`);
  catalog.homeTalks.forEach((talk, index) => {
    const match = catalogTalks.find((entry) => entry.id && entry.id === talk.id) || catalogTalks.find((entry) => entry.title === talk.title);
    if (match !== talk) fail(`homepage talk ${index} is not the catalog object for ${talk.title}`);
    if (match && (match.title !== talk.title || match.href !== talk.href || match.summary !== talk.summary)) {
      fail(`homepage talk ${index} strings differ from the catalog entry`);
    }
  });
  if (!failures.some((msg) => msg.startsWith("homepage talk"))) {
    pass("homepage talks are the catalog objects and strings");
  }
  const straight = catalogTalks.filter((talk) => /[']/.test(`${talk.title}${talk.summary}${talk.venue}`));
  if (straight.length) fail(`catalog still uses a straight apostrophe: ${straight.map((talk) => talk.title).join("; ")}`);
  else pass("catalog uses the typographic apostrophe");
  const tracked = catalogTalks.flatMap((talk) => [
    talk.href,
    ...(talk.appearances || []).map((appearance) => appearance.href),
  ]).filter((href) => href && /[?&]si=/.test(href));
  if (tracked.length) fail(`catalog still has si= share params: ${tracked.join("; ")}`);
  else pass("catalog URLs have no si= share params");

  const homeHtml = await fetch(`${origin}/`).then((res) => res.text());
  const speakingHtml = await fetch(`${origin}/speaking`).then((res) => res.text());
  for (const talk of catalog.homeTalks) {
    if (!homeHtml.includes(talk.title) || !speakingHtml.includes(talk.title)) {
      fail(`shared title missing from a page: ${talk.title}`);
    }
    if (talk.href && (!homeHtml.includes(talk.href) || !speakingHtml.includes(talk.href))) {
      fail(`shared href missing from a page: ${talk.href}`);
    }
  }
  if (homeHtml.includes("Developer's Workflow") || speakingHtml.includes("Developer's Workflow")) {
    fail("a speaking title still uses a straight apostrophe");
  }
  if (/[?&]si=/.test(homeHtml) || /[?&](?:amp;)?si=/.test(speakingHtml)) {
    fail("a speaking URL still includes si=");
  }
  if (!failures.some((msg) => msg.includes("shared title") || msg.includes("shared href") || msg.includes("straight apostrophe") || msg.includes("si="))) {
    pass("homepage and speaking share the catalog titles and hrefs");
  }
}

await browser.close();

if (failures.length) {
  console.error(`verify-speaking-page: ${failures.length} failed`);
  process.exit(1);
}
console.log("verify-speaking-page: ok");

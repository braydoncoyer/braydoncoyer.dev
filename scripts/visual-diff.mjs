#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const root = resolve(new URL("..", import.meta.url).pathname);
const url = process.argv[2] || "http://127.0.0.1:4321/";
const baselinePath = resolve(root, "tests/visual/baseline/home-main-line-2x.png");
const outDir = resolve(root, "tests/visual/output");
const chrome = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";
const overflowWidths = [320, 390, 640, 768];
const sharedDiffLimit = 1;

mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});
const response = await page.goto(url, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
const screenshotPath = resolve(outDir, "home-1440-dpr2.png");
await page.screenshot({ path: screenshotPath, fullPage: true });

async function inspectWidth(width) {
  const view = await browser.newPage({
    viewport: { width, height: 900 },
    deviceScaleFactor: 2,
  });
  await view.goto(url, { waitUntil: "networkidle" });
  await view.evaluate(() => document.fonts.ready);
  const metrics = await view.evaluate(() => {
    function rectsFor(el) {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].map((rect) => ({
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
      }));
    }
    function overlaps(a, b) {
      return a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    }
    const overlapsFound = [];
    for (const row of document.querySelectorAll("[data-speaking-row]")) {
      const title = row.querySelector("[data-speaking-title]");
      const venue = row.querySelector(".type-meta");
      if (!title || !venue) continue;
      const titleRects = rectsFor(title);
      const venueRects = rectsFor(venue);
      if (titleRects.some((titleRect) => venueRects.some((venueRect) => overlaps(titleRect, venueRect)))) {
        overlapsFound.push({
          kind: "speaking",
          title: title.textContent.trim(),
          venue: venue.textContent.trim(),
        });
      }
    }
    const writing = [...document.querySelectorAll("[data-writing-title]")];
    for (let i = 0; i < writing.length; i++) {
      const current = rectsFor(writing[i]);
      for (let j = i + 1; j < writing.length; j++) {
        const next = rectsFor(writing[j]);
        if (current.some((a) => next.some((b) => overlaps(a, b)))) {
          overlapsFound.push({
            kind: "writing",
            a: writing[i].textContent.trim(),
            b: writing[j].textContent.trim(),
          });
        }
      }
    }
    const mark = document.querySelector("[data-logicgate-mark]");
    const logicgate = document.querySelector("[data-logicgate-name]");
    let markOverlap = false;
    if (mark && logicgate) {
      const markRect = mark.getBoundingClientRect();
      const name = logicgate.childNodes;
      const textRects = [];
      for (const node of name) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
          const range = document.createRange();
          range.selectNodeContents(node);
          textRects.push(...range.getClientRects());
        }
      }
      markOverlap = textRects.some((rect) =>
        overlaps(markRect, {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        }),
      );
    }
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      overlaps: overlapsFound,
      markOverlap,
    };
  });
  await view.screenshot({
    path: resolve(outDir, `home-${width}-dpr2.png`),
    fullPage: true,
  });
  await view.close();
  return { width, ...metrics };
}

const widths = [];
for (const width of overflowWidths) {
  widths.push(await inspectWidth(width));
}
await browser.close();

const baseline = PNG.sync.read(readFileSync(baselinePath));
const actual = PNG.sync.read(readFileSync(screenshotPath));
const width = Math.max(baseline.width, actual.width);
const height = Math.max(baseline.height, actual.height);

function pad(src) {
  if (src.width === width && src.height === height) return src;
  const out = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (width * y + x) << 2;
      if (x < src.width && y < src.height) {
        const j = (src.width * y + x) << 2;
        out.data[i] = src.data[j];
        out.data[i + 1] = src.data[j + 1];
        out.data[i + 2] = src.data[j + 2];
        out.data[i + 3] = src.data[j + 3];
      } else {
        out.data[i] = 252;
        out.data[i + 1] = 252;
        out.data[i + 2] = 252;
        out.data[i + 3] = 255;
      }
    }
  }
  return out;
}

const left = pad(baseline);
const right = pad(actual);
const diff = new PNG({ width, height });
const mismatched = pixelmatch(left.data, right.data, diff.data, width, height, {
  threshold: 0.1,
});
const total = width * height;
const pct = (mismatched / total) * 100;

writeFileSync(resolve(outDir, "home-diff.png"), PNG.sync.write(diff));

const side = new PNG({ width: width * 2, height });
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const src = (width * y + x) << 2;
    const a = (width * 2 * y + x) << 2;
    const b = (width * 2 * y + x + width) << 2;
    side.data[a] = left.data[src];
    side.data[a + 1] = left.data[src + 1];
    side.data[a + 2] = left.data[src + 2];
    side.data[a + 3] = left.data[src + 3];
    side.data[b] = right.data[src];
    side.data[b + 1] = right.data[src + 1];
    side.data[b + 2] = right.data[src + 2];
    side.data[b + 3] = right.data[src + 3];
  }
}
writeFileSync(resolve(outDir, "home-side-by-side.png"), PNG.sync.write(side));

const sharedHeight = Math.min(2034, baseline.height, actual.height);
const sharedDiff = new PNG({ width: baseline.width, height: sharedHeight });
const sharedLeft = new PNG({ width: baseline.width, height: sharedHeight });
const sharedRight = new PNG({ width: baseline.width, height: sharedHeight });
for (let y = 0; y < sharedHeight; y++) {
  for (let x = 0; x < baseline.width; x++) {
    const i = (baseline.width * y + x) << 2;
    const bj = (baseline.width * y + x) << 2;
    const aj = (actual.width * y + x) << 2;
    sharedLeft.data[i] = baseline.data[bj];
    sharedLeft.data[i + 1] = baseline.data[bj + 1];
    sharedLeft.data[i + 2] = baseline.data[bj + 2];
    sharedLeft.data[i + 3] = baseline.data[bj + 3];
    if (x < actual.width) {
      sharedRight.data[i] = actual.data[aj];
      sharedRight.data[i + 1] = actual.data[aj + 1];
      sharedRight.data[i + 2] = actual.data[aj + 2];
      sharedRight.data[i + 3] = actual.data[aj + 3];
    }
  }
}
const sharedMismatched = pixelmatch(
  sharedLeft.data,
  sharedRight.data,
  sharedDiff.data,
  baseline.width,
  sharedHeight,
  { threshold: 0.1 },
);
writeFileSync(resolve(outDir, "home-diff-shared.png"), PNG.sync.write(sharedDiff));

function bandDiff(y0, y1) {
  const top = Math.max(0, y0);
  const bottom = Math.min(sharedHeight, y1);
  let count = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = 0; x < baseline.width; x++) {
      const i = (baseline.width * y + x) << 2;
      if (sharedDiff.data[i] === 255 && sharedDiff.data[i + 1] === 0 && sharedDiff.data[i + 2] === 0) {
        count += 1;
      }
    }
  }
  const pixels = baseline.width * (bottom - top);
  return {
    y0: top,
    y1: bottom,
    mismatched: count,
    pct: Number(((count / pixels) * 100).toFixed(4)),
  };
}

const sharedDiffPct = Number(
  ((sharedMismatched / (baseline.width * sharedHeight)) * 100).toFixed(4),
);
const failures = [];
if (sharedDiffPct > sharedDiffLimit) {
  failures.push(`sharedDiffPct ${sharedDiffPct} > ${sharedDiffLimit}`);
}
for (const view of widths) {
  if (view.scrollWidth > view.clientWidth) {
    failures.push(`${view.width}px overflow ${view.scrollWidth} > ${view.clientWidth}`);
  }
  if (view.overlaps.length) {
    failures.push(`${view.width}px overlapping rows: ${JSON.stringify(view.overlaps)}`);
  }
  if (view.markOverlap) {
    failures.push(`${view.width}px LogicGate mark overlaps the word`);
  }
}

const report = {
  url,
  status: response?.status() ?? null,
  baseline: { width: baseline.width, height: baseline.height },
  screenshot: { width: actual.width, height: actual.height },
  fullPageDiffPct: Number(pct.toFixed(4)),
  fullPageMismatched: mismatched,
  sharedDiffPct,
  regions: {
    headerThroughIntro: bandDiff(0, 700),
    projects: bandDiff(700, 1220),
    writing: bandDiff(1220, 1680),
    speaking: bandDiff(1680, 2034),
  },
  widths,
  failures,
};
writeFileSync(resolve(outDir, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (failures.length) {
  process.exitCode = 1;
}

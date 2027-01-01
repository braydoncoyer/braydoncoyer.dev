#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const root = resolve(new URL("..", import.meta.url).pathname);
const url = process.argv[2] || "http://127.0.0.1:4321/";
const baselinePath = resolve(root, "tests/visual/baseline/home-main-line-2x.png");
const outDir = resolve(root, "tests/visual/output");
const chrome = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";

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

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});
await mobile.goto(url, { waitUntil: "networkidle" });
await mobile.evaluate(() => document.fonts.ready);
const mobileMetrics = await mobile.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
}));
await mobile.screenshot({
  path: resolve(outDir, "home-390-dpr2.png"),
  fullPage: true,
});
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

const report = {
  url,
  status: response?.status() ?? null,
  baseline: { width: baseline.width, height: baseline.height },
  screenshot: { width: actual.width, height: actual.height },
  fullPageDiffPct: Number(pct.toFixed(4)),
  fullPageMismatched: mismatched,
  sharedDiffPct: Number(
    ((sharedMismatched / (baseline.width * sharedHeight)) * 100).toFixed(4),
  ),
  regions: {
    headerThroughIntro: bandDiff(0, 700),
    projects: bandDiff(700, 1220),
    writing: bandDiff(1220, 1680),
    speaking: bandDiff(1680, 2034),
  },
  mobile: mobileMetrics,
};
writeFileSync(resolve(outDir, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (mobileMetrics.scrollWidth > mobileMetrics.clientWidth) {
  process.exitCode = 1;
}

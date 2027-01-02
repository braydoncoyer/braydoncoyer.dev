#!/usr/bin/env node
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";

const root = resolve(new URL("..", import.meta.url).pathname);
const url = process.argv.find((arg) => arg.startsWith("http")) || "http://127.0.0.1:8787/";
const outDir = resolve(root, "tests/visual/output/writing-previews");
const chrome = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";
const failures = [];
const notes = [];

mkdirSync(outDir, { recursive: true });

function fail(msg) {
  failures.push(msg);
  console.log(`FAIL  ${msg}`);
}
function pass(msg) {
  console.log(`PASS  ${msg}`);
}

const html = await fetch(url).then((res) => res.text());
if (!html.includes("data-writing-list")) fail("homepage missing writing list");
else pass("homepage has writing list");
if (!html.includes("data-writing-card")) fail("homepage missing reused hover card");
else pass("homepage has one hover card");
if ((html.match(/<[^>]*data-writing-card/g) || []).length !== 1) {
  fail("expected exactly one hover card");
}
const cardHtml = html.match(/data-writing-card[\s\S]*?<\/div>/)?.[0] || "";
if (/<img\b[^>]*\ssrc=/.test(cardHtml)) fail("hover card image has a src before interaction");
else pass("hover card image has no src in HTML");
const previewUrls = [
  ...html.matchAll(/data-preview-src="([^"]+)"/g),
  ...html.matchAll(/data-preview-srcset="([^"]+)"/g),
].flatMap((match) => match[1].split(",").map((part) => part.trim().split(" ")[0]));

const previewScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .filter((body) => body.includes("data-writing-card"))
  .map((body) => ({ src: "inline", body, gzip: gzipSync(body).length }));
if (!previewScripts.length) {
  const astroDir = resolve(root, "dist/client/_astro");
  try {
    for (const name of readdirSync(astroDir)) {
      if (!name.endsWith(".js")) continue;
      const body = readFileSync(resolve(astroDir, name), "utf8");
      if (body.includes("data-writing-card")) {
        previewScripts.push({ src: `/_astro/${name}`, body, gzip: gzipSync(body).length });
      }
    }
  } catch {
    // The feature script is inlined on the homepage.
  }
}
if (!previewScripts.length) fail("could not find writing preview script");
else {
  const gzip = previewScripts.reduce((sum, item) => sum + item.gzip, 0);
  notes.push(`writing preview JS gzip ${gzip} bytes (${previewScripts.map((item) => item.src).join(", ")})`);
  console.log(notes.at(-1));
  if (gzip > 2048) fail(`writing preview JS is ${gzip} gzipped bytes, over 2048`);
  else pass(`writing preview JS is ${gzip} gzipped bytes`);
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });

async function desktopPage(extra = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    ...extra,
  });
  const page = await context.newPage();
  const images = [];
  page.on("request", (request) => {
    if (request.resourceType() === "image") images.push(request.url());
  });
  const response = await page.goto(url, { waitUntil: "networkidle" });
  if (!response || response.status() !== 200) fail(`desktop home status ${response?.status()}`);
  return { context, page, images };
}

{
  const { context, page, images } = await desktopPage();
  const previewHits = images.filter((src) => previewUrls.some((preview) => src.includes(preview)));
  if (previewHits.length) fail(`homepage loaded preview images before hover: ${previewHits.join(", ")}`);
  else pass("homepage loaded 0 preview images before hover");
  await page.screenshot({ path: resolve(outDir, "desktop-rest.png"), fullPage: false });

  const row = page.locator("[data-writing-row]").nth(1);
  const box = await row.boundingBox();
  if (!box) fail("missing writing row");
  else {
    await page.mouse.move(box.x + 40, box.y + box.height / 2);
    await page.waitForTimeout(250);
    const card = page.locator("[data-writing-card]");
    const open = await card.getAttribute("data-open");
    const hidden = await card.evaluate((el) => el.hidden);
    if (open !== "true" || hidden) fail("hover did not show the card");
    else pass("hover shows the card");
    const cardBox = await card.boundingBox();
    const cursorX = box.x + 40;
    if (!cardBox) fail("card has no box");
    else {
      const gap = cardBox.x - cursorX;
      notes.push(`card left gap ${gap.toFixed(1)}px`);
      if (gap < 20 || gap > 40) fail(`card is ${gap.toFixed(1)}px from cursor, expected about 28`);
      else pass("card sits about 28px right of the cursor");
      if (Math.round(cardBox.width) !== 240 || Math.round(cardBox.height) !== 135) {
        fail(`card size ${cardBox.width}x${cardBox.height}`);
      } else pass("card is 240x135");
    }
    const fill = await row.evaluate((el) => getComputedStyle(el, "::before").backgroundColor);
    if (!fill.includes("32, 32, 32") && !fill.includes("0.04")) {
      notes.push(`row fill ${fill}`);
    }
    await page.screenshot({ path: resolve(outDir, "desktop-hover.png") });
    if (cardBox) {
      await page.screenshot({
        path: resolve(outDir, "desktop-hover-card.png"),
        clip: {
          x: Math.max(0, cardBox.x - 12),
          y: Math.max(0, cardBox.y - 12),
          width: cardBox.width + 24,
          height: cardBox.height + 24,
        },
      });
      await page.screenshot({
        path: resolve(outDir, "desktop-hover-card-edge-3x.png"),
        clip: {
          x: cardBox.x,
          y: cardBox.y,
          width: 36,
          height: 36,
        },
      });
    }

    await page.mouse.move(box.x + 180, box.y + box.height / 2, { steps: 8 });
    await page.waitForTimeout(80);
    const transform = await card.evaluate((el) => el.style.transform);
    notes.push(`moving transform ${transform}`);
    if (!/rotate\(/.test(transform)) fail("card did not tilt while moving");
    else pass("card tilts while moving");
    await page.screenshot({ path: resolve(outDir, "desktop-tilt.png") });

    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    if ((await card.getAttribute("data-open")) === "true") fail("Escape did not hide the card");
    else pass("Escape hides the card");

    await page.mouse.move(box.x + 40, box.y + box.height / 2);
    await page.waitForTimeout(250);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(250);
    if ((await card.getAttribute("data-open")) === "true") fail("scroll did not hide the card");
    else pass("scroll hides the card");

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.move(box.x + 40, box.y + box.height / 2);
    await page.waitForTimeout(250);
    await page.mouse.move(10, 10);
    await page.waitForTimeout(250);
    if ((await card.getAttribute("data-open")) === "true") fail("pointer leave did not hide the card");
    else pass("pointer leave hides the card");
  }

  await page.keyboard.press("Tab");
  await page.locator("[data-writing-row]").first().focus();
  await page.waitForTimeout(250);
  const focusedCard = page.locator("[data-writing-card]");
  if ((await focusedCard.getAttribute("data-open")) !== "true") fail("keyboard focus did not show the card");
  else pass("keyboard focus shows the card");
  await page.screenshot({ path: resolve(outDir, "desktop-focus.png") });
  await context.close();
}

{
  const { context, page } = await desktopPage({ reducedMotion: "reduce" });
  const row = page.locator("[data-writing-row]").nth(1);
  const box = await row.boundingBox();
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.waitForTimeout(250);
  const card = page.locator("[data-writing-card]");
  const transform = await card.evaluate((el) => el.style.transform);
  notes.push(`reduced motion transform ${transform}`);
  if (/rotate|scale/.test(transform)) fail(`reduced motion still transforms: ${transform}`);
  else pass("reduced motion uses fade only");
  const before = await card.boundingBox();
  await page.mouse.move(box.x + 160, box.y + box.height / 2);
  await page.waitForTimeout(120);
  const after = await card.boundingBox();
  if (before && after && (Math.abs(before.x - after.x) > 1 || Math.abs(before.y - after.y) > 1)) {
    fail("reduced motion card still follows the cursor");
  } else pass("reduced motion card does not follow");
  await page.screenshot({ path: resolve(outDir, "desktop-reduced-motion.png") });
  await context.close();
}

async function touchFlow(width, name) {
  const context = await browser.newContext({
    viewport: { width, height: 1100 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  const rows = page.locator("[data-writing-row]");
  const first = rows.nth(1);
  const second = rows.nth(3);
  await first.tap();
  await page.waitForTimeout(200);
  if ((await first.getAttribute("aria-expanded")) !== "true") fail(`${name} first tap did not expand`);
  else pass(`${name} first tap expands`);
  const panel = page.locator(`#${await first.getAttribute("aria-controls")}`);
  if (await panel.isHidden()) fail(`${name} expanded panel is hidden`);
  const openHref = await panel.locator(".writing-touch-open").getAttribute("href");
  if (openHref !== (await first.getAttribute("href"))) fail(`${name} Open post href mismatch`);
  await page.screenshot({ path: resolve(outDir, `${name}-expanded.png`), fullPage: true });

  await second.tap();
  await page.waitForTimeout(200);
  if ((await first.getAttribute("aria-expanded")) !== "false") fail(`${name} tapping another row did not collapse the first`);
  else pass(`${name} tapping another row collapses the first`);
  if ((await second.getAttribute("aria-expanded")) !== "true") fail(`${name} second row did not expand`);
  await page.screenshot({ path: resolve(outDir, `${name}-switched.png`), fullPage: true });

  await Promise.all([page.waitForURL(/\/blog\//), second.tap()]);
  if (!page.url().includes("/blog/")) fail(`${name} second tap did not navigate`);
  else pass(`${name} second tap navigates`);
  await context.close();
}

await touchFlow(834, "tablet");
await touchFlow(390, "mobile");

{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const row = page.locator("[data-writing-row]").nth(1);
  const href = await row.getAttribute("href");
  await Promise.all([page.waitForURL(new RegExp(href.replace("/", "\\/"))), row.click()]);
  if (!page.url().includes(href)) fail("JS disabled row did not navigate");
  else pass("JS disabled rows are plain links");
  await context.close();
}

await browser.close();

for (const note of notes) console.log(`NOTE  ${note}`);
if (failures.length) {
  console.error(`verify-writing-previews: ${failures.length} failed`);
  process.exit(1);
}
console.log("verify-writing-previews: ok");

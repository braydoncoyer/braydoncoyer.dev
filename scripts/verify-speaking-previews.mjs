#!/usr/bin/env node
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";

const root = resolve(new URL("..", import.meta.url).pathname);
const url = process.argv.find((arg) => arg.startsWith("http")) || "http://127.0.0.1:8787/";
const origin = new URL(url).origin;
const fixtureUrl = `${origin}/speaking-preview-fixture`;
const wantFixtures = process.env.PREVIEW_FIXTURES === "1";
const outDir = resolve(root, "tests/visual/output/speaking-previews");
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
if (!html.includes("data-speaking-list")) fail("homepage missing speaking list");
else pass("homepage has speaking list");
if ((html.match(/<[^>]*data-writing-card/g) || []).length !== 1) {
  fail("expected exactly one hover card");
} else pass("homepage has one hover card");
if (html.includes("F40208") || html.includes("#F40208")) fail("homepage still has a red YouTube row icon");
else pass("homepage speaking rows have no YouTube icon");
if ((html.match(/data-speaking-row/g) || []).length !== 4) fail("homepage speaking row count changed");
else pass("homepage still has four speaking rows");

const previewUrls = [
  ...html.matchAll(/data-preview-src="([^"]+)"/g),
  ...html.matchAll(/data-preview-srcset="([^"]+)"/g),
].flatMap((match) => match[1].split(",").map((part) => part.trim().split(" ")[0]));

const previewScripts = [];
const astroDir = resolve(root, "dist/client/_astro");
try {
  for (const name of readdirSync(astroDir)) {
    if (!name.endsWith(".js")) continue;
    const body = readFileSync(resolve(astroDir, name), "utf8");
    if (body.includes("data-writing-card") || body.includes("data-preview-list")) {
      previewScripts.push({ src: `/_astro/${name}`, gzip: gzipSync(body).length });
    }
  }
} catch {
  // Dist may be served from another machine. Fall back to the live HTML.
}
if (!previewScripts.length) {
  const live = [...html.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map((match) => match[1]);
  for (const src of live) {
    const body = await fetch(new URL(src, origin)).then((res) => res.text());
    if (body.includes("data-writing-card") || body.includes("data-preview-list")) {
      previewScripts.push({ src, gzip: gzipSync(body).length });
    }
  }
}
if (!previewScripts.length) fail("could not find preview script");
else {
  const gzip = previewScripts.reduce((sum, item) => sum + item.gzip, 0);
  notes.push(`preview JS gzip ${gzip} bytes (${previewScripts.map((item) => item.src).join(", ")})`);
  console.log(notes.at(-1));
  if (previewScripts.length !== 1) fail(`expected one preview script, found ${previewScripts.length}`);
  else pass("speaking list adds no second preview script");
  if (gzip > 2048) fail(`preview JS is ${gzip} gzipped bytes, over 2048`);
  else pass(`preview JS is ${gzip} gzipped bytes`);
}

const fixtureResponse = await fetch(fixtureUrl);
const fixtureHtml = await fixtureResponse.text();
if (wantFixtures) {
  if (fixtureResponse.status !== 200) fail(`fixture status ${fixtureResponse.status}, expected 200`);
  if (!fixtureHtml.includes("FullStack") || !fixtureHtml.includes("Live Link Previews")) {
    fail("fixture page missing Twitter Space or no-recording rows");
  } else pass("fixture page has Twitter Space and no-recording rows");
  if (fixtureHtml.includes('href="/speaking-preview-fixture"')) {
    fail("fixture page is linked from itself unexpectedly");
  }
} else if (fixtureResponse.status !== 404) {
  fail(`public fixture status ${fixtureResponse.status}, expected 404`);
} else pass("public build returns 404 for /speaking-preview-fixture");

const browser = await chromium.launch({ executablePath: chrome, headless: true });

async function desktopPage(target, extra = {}) {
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
  const response = await page.goto(target, { waitUntil: "networkidle" });
  if (!response || response.status() !== 200) fail(`status ${response?.status()} for ${target}`);
  return { context, page, images };
}

{
  const { context, page, images } = await desktopPage(url);
  const previewHits = images.filter((src) => previewUrls.some((preview) => src.includes(preview)));
  if (previewHits.length) fail(`homepage loaded preview images before hover: ${previewHits.join(", ")}`);
  else pass("homepage loaded 0 preview images before hover");

  const rows = page.locator("[data-speaking-list] [data-preview-row]");
  if ((await rows.count()) !== 4) fail("expected four speaking preview rows");
  const labels = ["Watch on YouTube", "Watch on YouTube", "Watch on GitNation", "Watch on YouTube"];
  for (let i = 0; i < 4; i++) {
    const row = rows.nth(i);
    await row.scrollIntoViewIfNeeded();
    await page.waitForTimeout(180);
    const box = await row.boundingBox();
    if (!box) {
      fail(`missing speaking row ${i}`);
      continue;
    }
    await page.mouse.move(box.x + 40, box.y + box.height / 2);
    await page.waitForTimeout(250);
    const card = page.locator("[data-writing-card]");
    if ((await card.getAttribute("data-open")) !== "true") fail(`hover did not show speaking card for row ${i}`);
    const label = await card.locator("[data-preview-pill-label]").textContent();
    if (label !== labels[i]) fail(`row ${i} pill is ${label}, expected ${labels[i]}`);
    else pass(`row ${i} pill is ${labels[i]}`);
    const cardBox = await card.boundingBox();
    if (cardBox && (Math.round(cardBox.width) !== 240 || Math.round(cardBox.height) !== 135)) {
      fail(`speaking card size ${cardBox.width}x${cardBox.height}`);
    }
    await page.screenshot({ path: resolve(outDir, `desktop-hover-row-${i + 1}.png`) });
    if (cardBox) {
      await page.screenshot({
        path: resolve(outDir, `desktop-hover-row-${i + 1}-card.png`),
        clip: {
          x: Math.max(0, cardBox.x - 12),
          y: Math.max(0, cardBox.y - 12),
          width: cardBox.width + 24,
          height: cardBox.height + 24,
        },
      });
    }
  }

  const first = rows.nth(0);
  await first.scrollIntoViewIfNeeded();
  await page.waitForTimeout(180);
  const firstBox = await first.boundingBox();
  await page.mouse.move(firstBox.x + 40, firstBox.y + firstBox.height / 2);
  await page.waitForTimeout(250);
  const card = page.locator("[data-writing-card]");
  const pill = card.locator("[data-preview-pill]");
  const pillBox = await pill.boundingBox();
  const pillStyle = await pill.evaluate((el) => {
    const style = getComputedStyle(el);
    const label = el.querySelector("[data-preview-pill-label]");
    const labelStyle = label ? getComputedStyle(label) : null;
    return {
      width: el.getBoundingClientRect().width,
      height: el.getBoundingClientRect().height,
      padding: `${style.paddingTop} ${style.paddingRight} ${style.paddingBottom} ${style.paddingLeft}`,
      radius: style.borderRadius,
      background: style.backgroundColor,
      font: labelStyle?.fontFamily,
      size: labelStyle?.fontSize,
      weight: labelStyle?.fontWeight,
      line: labelStyle?.lineHeight,
    };
  });
  notes.push(
    `youtube pill ${pillStyle.width.toFixed(1)}x${pillStyle.height.toFixed(1)} pad ${pillStyle.padding} font ${pillStyle.size} ${pillStyle.weight} ${pillStyle.line}`,
  );
  if (!pillBox) fail("youtube pill has no box");
  else {
    if (Math.abs(pillBox.height - 20) > 2) fail(`youtube pill height ${pillBox.height}`);
    else pass("youtube pill height is about 20px");
    if (Math.abs(pillBox.width - 141) > 6) fail(`youtube pill width ${pillBox.width}, expected about 141`);
    else pass(`youtube pill width is ${pillBox.width.toFixed(1)}px`);
  }
  if (pillStyle.padding !== "4px 8px 4px 6px") fail(`pill padding ${pillStyle.padding}`);
  else pass("pill padding is 4px 8px 4px 6px");
  if (pillStyle.size !== "12px" || pillStyle.weight !== "500" || pillStyle.line !== "12px") {
    fail(`pill type ${pillStyle.size} ${pillStyle.weight} ${pillStyle.line}`);
  } else pass("pill type is Inter 12px weight 500 line-height 12px");

  const cardBox = await card.boundingBox();
  if (cardBox && pillBox) {
    const zoom = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 4,
    });
    const zoomPage = await zoom.newPage();
    await zoomPage.goto(url, { waitUntil: "networkidle" });
    const zoomRow = zoomPage.locator("[data-speaking-list] [data-preview-row]").nth(0);
    await zoomRow.scrollIntoViewIfNeeded();
    await zoomPage.waitForTimeout(180);
    const zoomBox = await zoomRow.boundingBox();
    await zoomPage.mouse.move(zoomBox.x + 40, zoomBox.y + zoomBox.height / 2);
    await zoomPage.waitForTimeout(280);
    const zoomCard = zoomPage.locator("[data-writing-card]");
    const zoomPill = await zoomCard.locator("[data-preview-pill]").boundingBox();
    const zoomCardBox = await zoomCard.boundingBox();
    if (zoomPill) {
      await zoomPage.screenshot({
        path: resolve(outDir, "desktop-pill-4x.png"),
        clip: {
          x: Math.max(0, zoomPill.x - 4),
          y: Math.max(0, zoomPill.y - 4),
          width: zoomPill.width + 8,
          height: zoomPill.height + 8,
        },
      });
    }
    if (zoomCardBox) {
      await zoomPage.screenshot({
        path: resolve(outDir, "desktop-card-edge-4x.png"),
        clip: { x: zoomCardBox.x, y: zoomCardBox.y, width: 28, height: 28 },
      });
    }
    await zoom.close();
  }

  const writing = page.locator("[data-writing-row]").nth(0);
  await writing.scrollIntoViewIfNeeded();
  const writingBox = await writing.boundingBox();
  await page.mouse.move(writingBox.x + 40, writingBox.y + writingBox.height / 2);
  await page.waitForTimeout(250);
  if ((await card.getAttribute("data-open")) !== "true") fail("writing hover lost the shared card");
  const writingPillHidden = await card.locator("[data-preview-pill]").evaluate((el) => el.hidden);
  if (!writingPillHidden) fail("writing preview still shows a host pill");
  else pass("writing preview hides the host pill");
  await page.evaluate(() => {
    window.__cross = [];
    const node = document.querySelector("[data-writing-card]");
    const sample = () => {
      window.__cross.push({ hidden: node.hidden, open: node.dataset.open || "" });
      if (window.__cross.length < 40) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await first.scrollIntoViewIfNeeded();
  const speakingBox = await first.boundingBox();
  await page.mouse.move(speakingBox.x + 40, speakingBox.y + speakingBox.height / 2, { steps: 12 });
  await page.waitForTimeout(300);
  const cross = await page.evaluate(() => window.__cross);
  const closed = cross.filter((frame) => frame.hidden || frame.open !== "true");
  notes.push(`writing-to-speaking frames ${cross.length}, closed ${closed.length}`);
  if ((await card.getAttribute("data-open")) !== "true") fail("moving from writing to speaking hid the card");
  else pass("moving from writing to speaking keeps the card open");
  const speakingLabel = await card.locator("[data-preview-pill-label]").textContent();
  if (speakingLabel !== "Watch on YouTube") fail("speaking card did not swap in place");
  else pass("card swaps in place from writing to speaking");
  await page.screenshot({ path: resolve(outDir, "desktop-cross-list.png") });

  await page.mouse.move(10, 10);
  await page.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() =>
      Boolean(document.activeElement?.closest("[data-speaking-list]")),
    );
    if (focused) break;
  }
  await page.locator("[data-speaking-list] [data-preview-row]:focus").scrollIntoViewIfNeeded();
  await page.waitForTimeout(280);
  if ((await card.getAttribute("data-open")) !== "true") fail("keyboard focus did not show the speaking card");
  else pass("keyboard focus shows the speaking card");
  await page.screenshot({ path: resolve(outDir, "desktop-focus.png") });
  await context.close();
}

{
  const { context, page } = await desktopPage(url, { reducedMotion: "reduce" });
  const row = page.locator("[data-speaking-list] [data-preview-row]").nth(0);
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(180);
  const box = await row.boundingBox();
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.waitForTimeout(250);
  const transform = await page.locator("[data-writing-card]").evaluate((el) => el.style.transform);
  notes.push(`reduced motion transform ${transform}`);
  if (/rotate|scale/.test(transform)) fail(`reduced motion still transforms: ${transform}`);
  else pass("reduced motion uses fade only");
  await page.screenshot({ path: resolve(outDir, "desktop-reduced-motion.png") });
  await context.close();
}

if (wantFixtures) {
  const { context, page } = await desktopPage(fixtureUrl);
  const space = page.locator("[data-preview-row]").nth(0);
  const spaceBox = await space.boundingBox();
  await page.mouse.move(spaceBox.x + 40, spaceBox.y + spaceBox.height / 2);
  await page.waitForTimeout(250);
  const card = page.locator("[data-writing-card]");
  if ((await card.getAttribute("data-open")) !== "true") fail("twitter space hover did not show a card");
  const face = await card.getAttribute("data-preview-face");
  const label = await card.locator("[data-preview-pill-label]").textContent();
  const title = await card.locator("[data-preview-space-title]").textContent();
  if (face !== "space") fail(`twitter space face is ${face}`);
  if (label !== "Listen on X") fail(`twitter space pill is ${label}`);
  if (!title?.includes("FullStack")) fail(`twitter space title is ${title}`);
  else pass("twitter space shows the typographic card and Listen on X");
  await page.screenshot({ path: resolve(outDir, "fixture-twitter-desktop.png") });
  const cardBox = await card.boundingBox();
  if (cardBox) {
    await page.screenshot({
      path: resolve(outDir, "fixture-twitter-card.png"),
      clip: {
        x: Math.max(0, cardBox.x - 12),
        y: Math.max(0, cardBox.y - 12),
        width: cardBox.width + 24,
        height: cardBox.height + 24,
      },
    });
  }

  await page.mouse.move(10, 10);
  await page.waitForTimeout(280);
  const none = page.locator("[data-speaking-row]").nth(1);
  const noneBox = await none.boundingBox();
  await page.mouse.move(noneBox.x + 40, noneBox.y + 12);
  await page.waitForTimeout(250);
  if ((await card.getAttribute("data-open")) === "true") fail("no-recording row showed a card");
  else pass("no-recording row shows no card");
  const noneLink = await none.locator("a").count();
  if (noneLink) fail("no-recording row is still a link");
  else pass("no-recording row is not a link");
  await page.screenshot({ path: resolve(outDir, "fixture-no-recording-desktop.png") });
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
  const rows = page.locator("[data-speaking-list] [data-preview-row]");
  const first = rows.nth(0);
  await first.scrollIntoViewIfNeeded();
  await first.tap();
  await page.waitForTimeout(200);
  if ((await first.getAttribute("aria-expanded")) !== "true") fail(`${name} first tap did not expand`);
  else pass(`${name} first tap expands`);
  const panel = page.locator(`#${await first.getAttribute("aria-controls")}`);
  if (await panel.isHidden()) fail(`${name} expanded panel is hidden`);
  const cta = await panel.locator(".writing-touch-open").textContent();
  if (cta?.trim() !== "Watch →") fail(`${name} CTA is ${cta}`);
  else pass(`${name} CTA is Watch →`);
  const pill = await panel.locator(".preview-pill-label").textContent();
  if (pill !== "Watch on YouTube") fail(`${name} expanded pill is ${pill}`);
  await page.screenshot({ path: resolve(outDir, `${name}-expanded.png`), fullPage: true });
  const href = await first.getAttribute("href");
  await Promise.all([
    page.waitForRequest((request) => request.isNavigationRequest() && request.url() === href),
    first.tap(),
  ]);
  pass(`${name} second tap navigates`);
  await context.close();
}

await touchFlow(834, "tablet");
await touchFlow(390, "mobile");

if (wantFixtures) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 1100 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(fixtureUrl, { waitUntil: "networkidle" });
  const space = page.locator("[data-preview-row]").nth(0);
  await space.tap();
  await page.waitForTimeout(200);
  const panel = page.locator(`#${await space.getAttribute("aria-controls")}`);
  const cta = await panel.locator(".writing-touch-open").textContent();
  if (cta?.trim() !== "Listen →") fail(`fixture mobile CTA is ${cta}`);
  else pass("fixture mobile CTA is Listen →");
  await page.screenshot({ path: resolve(outDir, "fixture-twitter-mobile.png"), fullPage: true });
  const none = page.locator("[data-speaking-row]").nth(1);
  await none.tap();
  await page.waitForTimeout(200);
  if (await none.locator(".speaking-touch").count()) {
    fail("no-recording tap expanded a panel");
  } else pass("no-recording tap does not expand");
  await page.screenshot({ path: resolve(outDir, "fixture-no-recording-mobile.png"), fullPage: true });
  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const row = page.locator("[data-speaking-list] a[data-preview-row]").nth(0);
  const href = await row.getAttribute("href");
  await Promise.all([
    page.waitForRequest((request) => request.isNavigationRequest() && request.url() === href),
    row.click(),
  ]);
  pass("JS disabled speaking rows are plain links");
  if (wantFixtures) {
    await page.goto(fixtureUrl, { waitUntil: "domcontentloaded" });
    const none = page.locator("[data-speaking-row]").nth(1);
    if (await none.locator("a").count()) fail("JS disabled no-recording row is a link");
    else pass("JS disabled no-recording row stays text");
  }
  await context.close();
}

await browser.close();

for (const note of notes) console.log(`NOTE  ${note}`);
if (failures.length) {
  console.error(`verify-speaking-previews: ${failures.length} failed`);
  process.exit(1);
}
console.log("verify-speaking-previews: ok");

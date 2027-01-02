#!/usr/bin/env node
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";

const root = resolve(new URL("..", import.meta.url).pathname);
const url = process.argv.find((arg) => arg.startsWith("http")) || "http://127.0.0.1:8787/";
const origin = new URL(url).origin;
const speakingUrl = `${origin}/speaking`;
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

const speakingResponse = await fetch(speakingUrl);
const speakingHtml = await speakingResponse.text();
if (speakingResponse.status !== 200) fail(`/speaking status ${speakingResponse.status}, expected 200`);
else pass("/speaking returns 200");
if (!speakingHtml.includes("FullStack") || !speakingHtml.includes("Live Link Previews")) {
  fail("/speaking missing Twitter Space or no-recording rows");
} else pass("/speaking has Twitter Space and no-recording rows");
if (speakingHtml.includes("F40208") || speakingHtml.includes("#F40208")) {
  fail("/speaking still has a red YouTube row icon");
} else pass("/speaking speaking rows have no YouTube icon");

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

{
  const { context, page, images } = await desktopPage(speakingUrl);
  const speakingPreviewUrls = [
    ...speakingHtml.matchAll(/data-preview-src="([^"]+)"/g),
    ...speakingHtml.matchAll(/data-preview-srcset="([^"]+)"/g),
  ].flatMap((match) => match[1].split(",").map((part) => part.trim().split(" ")[0]));
  const previewHits = images.filter((src) =>
    speakingPreviewUrls.some((preview) => src.includes(preview)),
  );
  if (previewHits.length) fail(`/speaking loaded preview images before hover: ${previewHits.join(", ")}`);
  else pass("/speaking loaded 0 preview images before hover");

  const youtube = page.locator("[data-preview-row]").filter({ hasText: "What’s New in Tailwind CSS v4?" });
  await youtube.scrollIntoViewIfNeeded();
  await page.waitForTimeout(180);
  const youtubeBox = await youtube.boundingBox();
  await page.mouse.move(youtubeBox.x + 40, youtubeBox.y + youtubeBox.height / 2);
  await page.waitForTimeout(250);
  const card = page.locator("[data-writing-card]");
  if ((await card.getAttribute("data-open")) !== "true") fail("speaking YouTube hover did not show a card");
  const youtubeLabel = await card.locator("[data-preview-pill-label]").textContent();
  if (youtubeLabel !== "Watch on YouTube") fail(`speaking YouTube pill is ${youtubeLabel}`);
  else pass("speaking YouTube hover shows Watch on YouTube");
  await page.screenshot({ path: resolve(outDir, "speaking-youtube-desktop.png") });

  const gitnation = page.locator("[data-preview-row]").filter({ hasText: "Second Brain" });
  await gitnation.scrollIntoViewIfNeeded();
  await page.waitForTimeout(180);
  const gitnationBox = await gitnation.boundingBox();
  await page.mouse.move(gitnationBox.x + 40, gitnationBox.y + gitnationBox.height / 2);
  await page.waitForTimeout(250);
  const gitnationLabel = await card.locator("[data-preview-pill-label]").textContent();
  if (gitnationLabel !== "Watch on GitNation") fail(`speaking GitNation pill is ${gitnationLabel}`);
  else pass("speaking GitNation hover shows Watch on GitNation");
  await page.screenshot({ path: resolve(outDir, "speaking-gitnation-desktop.png") });

  const stir = page.locator("[data-speaking-venue]").filter({ hasText: "Stir Trek 2025" });
  await stir.scrollIntoViewIfNeeded();
  await page.waitForTimeout(180);
  const stirBox = await stir.boundingBox();
  await page.mouse.move(stirBox.x + 20, stirBox.y + stirBox.height / 2);
  await page.waitForTimeout(250);
  if ((await card.getAttribute("data-open")) !== "true") fail("Stir Trek venue hover did not show a card");
  else pass("Stir Trek venue hover shows a YouTube card");
  await page.screenshot({ path: resolve(outDir, "speaking-stir-trek-desktop.png") });

  const space = page.locator("[data-preview-row]").filter({ hasText: "FullStack" });
  await space.scrollIntoViewIfNeeded();
  await page.waitForTimeout(180);
  const spaceBox = await space.boundingBox();
  await page.mouse.move(spaceBox.x + 40, spaceBox.y + spaceBox.height / 2);
  await page.waitForTimeout(250);
  if ((await card.getAttribute("data-open")) !== "true") fail("twitter space hover did not show a card");
  const face = await card.getAttribute("data-preview-face");
  const label = await card.locator("[data-preview-pill-label]").textContent();
  const title = await card.locator("[data-preview-space-title]").textContent();
  if (face !== "space") fail(`twitter space face is ${face}`);
  if (label !== "Listen on X") fail(`twitter space pill is ${label}`);
  if (!title?.includes("FullStack")) fail(`twitter space title is ${title}`);
  else pass("twitter space shows the typographic card and Listen on X");
  await page.screenshot({ path: resolve(outDir, "speaking-twitter-desktop.png") });
  const cardBox = await card.boundingBox();
  if (cardBox) {
    await page.screenshot({
      path: resolve(outDir, "speaking-twitter-card.png"),
      clip: {
        x: Math.max(0, cardBox.x - 12),
        y: Math.max(0, cardBox.y - 12),
        width: cardBox.width + 24,
        height: cardBox.height + 24,
      },
    });
  }

  const none = page.locator("[data-speaking-row]").filter({ hasText: "Live Link Previews" });
  await none.scrollIntoViewIfNeeded();
  const noneBox = await none.boundingBox();
  await page.mouse.move(noneBox.x + 40, noneBox.y + 12);
  await page.waitForTimeout(250);
  if ((await card.getAttribute("data-open")) === "true") fail("no-recording row showed a card");
  else pass("no-recording row shows no card");
  const noneLink = await none.locator("a").count();
  if (noneLink) fail("no-recording row is still a link");
  else pass("no-recording row is not a link");
  await page.screenshot({ path: resolve(outDir, "speaking-no-recording-desktop.png") });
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

{
  const context = await browser.newContext({
    viewport: { width: 390, height: 1100 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(speakingUrl, { waitUntil: "networkidle" });
  const space = page.locator("[data-preview-row]").filter({ hasText: "FullStack" });
  await space.scrollIntoViewIfNeeded();
  await space.tap();
  await page.waitForTimeout(200);
  const panel = page.locator(`#${await space.getAttribute("aria-controls")}`);
  const cta = await panel.locator(".writing-touch-open").textContent();
  if (cta?.trim() !== "Listen →") fail(`speaking mobile Twitter CTA is ${cta}`);
  else pass("speaking mobile Twitter CTA is Listen →");
  await page.screenshot({ path: resolve(outDir, "speaking-twitter-mobile.png"), fullPage: true });
  const none = page.locator("[data-speaking-row]").filter({ hasText: "Live Link Previews" });
  await none.scrollIntoViewIfNeeded();
  await none.locator("[data-speaking-title]").tap({ force: true });
  await page.waitForTimeout(200);
  if (await none.locator(".speaking-touch:not([hidden])").count()) {
    fail("no-recording tap expanded a panel");
  } else pass("no-recording tap does not expand");
  if ((await space.getAttribute("aria-expanded")) === "true") {
    fail("tapping a no-recording row left the Twitter Space panel open");
  } else pass("tapping a no-recording row collapses the open panel");
  await page.screenshot({ path: resolve(outDir, "speaking-no-recording-mobile.png"), fullPage: true });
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
  await page.goto(speakingUrl, { waitUntil: "domcontentloaded" });
  const speakingRow = page.locator("[data-speaking-list] a[data-preview-row]").nth(0);
  const speakingHref = await speakingRow.getAttribute("href");
  await Promise.all([
    page.waitForRequest((request) => request.isNavigationRequest() && request.url() === speakingHref),
    speakingRow.click(),
  ]);
  pass("JS disabled /speaking rows are plain links");
  await page.goto(speakingUrl, { waitUntil: "domcontentloaded" });
  const none = page.locator("[data-speaking-row]").filter({ hasText: "Live Link Previews" });
  if (await none.locator("a").count()) fail("JS disabled no-recording row is a link");
  else pass("JS disabled no-recording row stays text");
  await context.close();
}

await browser.close();

for (const note of notes) console.log(`NOTE  ${note}`);
if (failures.length) {
  console.error(`verify-speaking-previews: ${failures.length} failed`);
  process.exit(1);
}
console.log("verify-speaking-previews: ok");

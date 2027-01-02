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
  const writingPreviewUrls = await page.$$eval("[data-writing-list] [data-preview-src]", (rows) =>
    rows.flatMap((row) => [row.getAttribute("data-preview-src") || "", row.getAttribute("data-preview-srcset") || ""]),
  );
  const previewHits = images.filter((src) =>
    writingPreviewUrls.some((preview) => preview.split(",").some((part) => src.includes(part.trim().split(" ")[0] || "missing"))),
  );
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
    await page.waitForTimeout(280);
    if ((await card.getAttribute("data-open")) === "true") fail("pointer leave did not hide the card");
    else pass("pointer leave hides the card");

    const clickRow = page.locator("[data-writing-row]").nth(1);
    const clickBox = await clickRow.boundingBox();
    const clickX = clickBox.x + 40;
    const clickY = clickBox.y + clickBox.height / 2;
    await page.mouse.move(clickX, clickY);
    await page.waitForTimeout(250);
    const beforeClick = await card.boundingBox();
    await clickRow.evaluate((row) => {
      row.addEventListener("click", (event) => event.preventDefault(), { once: true });
    });
    await page.mouse.click(clickX, clickY);
    await page.waitForTimeout(50);
    const afterClick = await card.boundingBox();
    const clickCursor = { x: clickX, y: clickY };
    notes.push(
      `click card ${afterClick ? `${afterClick.x.toFixed(1)},${afterClick.y.toFixed(1)}` : "missing"} cursor ${clickCursor.x.toFixed(1)},${clickCursor.y.toFixed(1)}`,
    );
    if (!beforeClick || !afterClick) fail("click test lost the card box");
    else if (Math.abs(afterClick.x - beforeClick.x) > 4 || Math.abs(afterClick.y - beforeClick.y) > 4) {
      fail(
        `mouse click moved the card from ${beforeClick.x.toFixed(1)},${beforeClick.y.toFixed(1)} to ${afterClick.x.toFixed(1)},${afterClick.y.toFixed(1)}`,
      );
    } else if (Math.abs(afterClick.x - (clickX + 28)) > 8) {
      fail(`mouse click left the card ${afterClick.x.toFixed(1)}px, not near cursor+28`);
    } else pass("mouse click leaves the card at the cursor");
    await page.screenshot({ path: resolve(outDir, "desktop-click.png") });

    await page.mouse.move(10, 10);
    await page.waitForTimeout(280);
    const first = page.locator("[data-writing-row]").nth(0);
    const second = page.locator("[data-writing-row]").nth(1);
    const firstBox = await first.boundingBox();
    const secondBox = await second.boundingBox();
    await page.mouse.move(firstBox.x + 40, firstBox.y + firstBox.height / 2);
    await page.waitForTimeout(280);
    await page.evaluate(() => {
      window.__previewFrames = [];
      const node = document.querySelector("[data-writing-card]");
      const sample = () => {
        const scale = /scale\(([^)]+)\)/.exec(node.style.transform);
        window.__previewFrames.push({
          open: node.dataset.open || "",
          hidden: node.hidden,
          scale: scale ? Number(scale[1]) : null,
          src: node.querySelector("img")?.getAttribute("src") || "",
        });
        if (window.__previewFrames.length < 36) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    const gapY = (firstBox.y + firstBox.height + secondBox.y) / 2;
    await page.mouse.move(firstBox.x + 40, gapY, { steps: 4 });
    await page.mouse.move(secondBox.x + 40, secondBox.y + secondBox.height / 2, { steps: 4 });
    await page.waitForTimeout(400);
    const frames = await page.evaluate(() => window.__previewFrames);
    const closed = frames.filter((frame) => frame.hidden || frame.open !== "true");
    const replayed = frames.filter((frame) => frame.scale != null && frame.scale < 0.98);
    notes.push(`row-to-row frames ${frames.length}, closed ${closed.length}, scale replay ${replayed.length}`);
    notes.push(`row-to-row scale ${frames.map((frame) => frame.scale?.toFixed(3) ?? "none").join(" ")}`);
    if (!frames.length) fail("row-to-row frame log is empty");
    else if (closed.length) fail("row-to-row movement hid the card");
    else if (replayed.length) fail("row-to-row movement replayed the scale-in");
    else pass("row-to-row movement keeps the card open without replaying scale");
    const swapped = await second.getAttribute("data-preview-src");
    const shownSrc = await card.locator("img").getAttribute("src");
    if (!swapped || !shownSrc || !shownSrc.includes(swapped.split("/").pop() || "missing")) {
      fail(`row-to-row did not swap the preview image (${shownSrc})`);
    } else pass("row-to-row swaps the preview image");
    await page.screenshot({ path: resolve(outDir, "desktop-row-swap.png") });

    await page.mouse.move(10, 10);
    await page.waitForTimeout(280);
    await page.evaluate(() => {
      window.__flash = false;
      const node = document.querySelector("[data-writing-card]");
      const watch = () => {
        if (!node.hidden && node.dataset.open === "true") window.__flash = true;
        if (!window.__flashDone) requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
    await page.evaluate(async () => {
      const list = document.querySelector("[data-preview-list]");
      const rows = [...document.querySelectorAll("[data-writing-row]")];
      for (const row of rows) {
        const box = row.getBoundingClientRect();
        row.dispatchEvent(
          new PointerEvent("pointermove", {
            bubbles: true,
            pointerType: "mouse",
            clientX: box.left + 40,
            clientY: box.top + box.height / 2,
          }),
        );
      }
      list.dispatchEvent(new PointerEvent("pointerleave", { bubbles: true, pointerType: "mouse" }));
    });
    await page.waitForTimeout(220);
    await page.evaluate(() => {
      window.__flashDone = true;
    });
    const flashed = await page.evaluate(() => window.__flash);
    if (flashed || (await card.getAttribute("data-open")) === "true") fail("fast pass across the list flashed the card");
    else pass("fast pass across the list does not flash the card");
  }

  await page.mouse.move(10, 10);
  await page.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => document.activeElement?.hasAttribute("data-writing-row"));
    if (focused) break;
  }
  await page.waitForTimeout(250);
  const focusedCard = page.locator("[data-writing-card]");
  const focusedRow = page.locator("[data-writing-row]:focus");
  if ((await focusedCard.getAttribute("data-open")) !== "true") fail("keyboard focus did not show the card");
  else pass("keyboard focus shows the card");
  const focusRowBox = await focusedRow.boundingBox();
  const focusCardBox = await focusedCard.boundingBox();
  if (!focusRowBox || !focusCardBox) fail("keyboard focus card or row has no box");
  else {
    const anchorGap = focusCardBox.x - (focusRowBox.x + focusRowBox.width);
    notes.push(`keyboard anchor gap ${anchorGap.toFixed(1)}px`);
    if (anchorGap < 16 || anchorGap > 48) fail(`keyboard focus card is ${anchorGap.toFixed(1)}px from the row, expected about 28`);
    else pass("keyboard focus anchors the card to the row");
  }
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
  const placed = await card.boundingBox();
  if (!placed || !box || Math.abs(placed.x - (box.x + 40 + 28)) > 8) {
    fail(`reduced motion card is not placed by the cursor (${placed ? placed.x.toFixed(1) : "missing"})`);
  } else pass("reduced motion places the card by the cursor");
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

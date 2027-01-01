#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(new URL("..", import.meta.url).pathname);
const url =
  process.argv.find((arg) => arg.startsWith("http")) || "http://127.0.0.1:4321/";
const outDir = resolve(root, "tests/visual/output");
const chrome = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";

const desktopSlots = [
  { id: "slot-1", x: 0, y: 0, w: 176, h: 168 },
  { id: "slot-2", x: 0, y: 180, w: 176, h: 276 },
  { id: "slot-3", x: 188, y: 0, w: 280, h: 188 },
  { id: "slot-4", x: 211, y: 208, w: 88, h: 88 },
  { id: "slot-5", x: 334, y: 200, w: 134, h: 104 },
  { id: "slot-6", x: 188, y: 316, w: 280, h: 140 },
  { id: "slot-7", x: 480, y: 0, w: 160, h: 248 },
  { id: "slot-8", x: 480, y: 260, w: 160, h: 196 },
];

const mobileSlots = [
  { id: "slot-1", x: 0, y: 0, w: 168, h: 160 },
  { id: "slot-2", x: 0, y: 172, w: 168, h: 264 },
  { id: "slot-3", x: 180, y: 0, w: 170, h: 114 },
  { id: "slot-4", x: 180, y: 124, w: 72, h: 72 },
  { id: "slot-5", x: 262, y: 124, w: 88, h: 68 },
  { id: "slot-6", x: 0, y: 448, w: 170, h: 85 },
  { id: "slot-7", x: 180, y: 206, w: 170, h: 264 },
  { id: "slot-8", x: 180, y: 482, w: 170, h: 208 },
];

mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});

async function measure(width, expected, stage) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    deviceScaleFactor: 2,
  });
  const response = await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const measured = await page.evaluate(() => {
    const stageEl = document.querySelector("[data-museum-stage]");
    if (!stageEl) return null;
    const stageBox = stageEl.getBoundingClientRect();
    const slots = [...document.querySelectorAll("[data-museum-slot]")].map(
      (el) => {
        const box = el.getBoundingClientRect();
        return {
          id: el.getAttribute("data-museum-slot"),
          x: box.left - stageBox.left,
          y: box.top - stageBox.top,
          w: box.width,
          h: box.height,
        };
      },
    );
    return {
      stage: { w: stageBox.width, h: stageBox.height },
      slots,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
  const section = page.locator("section").filter({ hasText: "museum" }).last();
  await section.screenshot({
    path: resolve(outDir, `museum-${width}.png`),
  });
  await page.close();

  if (!measured) {
    return {
      width,
      status: response?.status() ?? null,
      error: "museum stage missing",
      maxDelta: null,
      slots: [],
    };
  }

  const slots = expected.map((want) => {
    const got = measured.slots.find((slot) => slot.id === want.id);
    if (!got) {
      return { id: want.id, missing: true, delta: null };
    }
    const delta = Math.max(
      Math.abs(got.x - want.x),
      Math.abs(got.y - want.y),
      Math.abs(got.w - want.w),
      Math.abs(got.h - want.h),
    );
    return {
      id: want.id,
      expected: want,
      actual: {
        x: Number(got.x.toFixed(2)),
        y: Number(got.y.toFixed(2)),
        w: Number(got.w.toFixed(2)),
        h: Number(got.h.toFixed(2)),
      },
      delta: Number(delta.toFixed(2)),
    };
  });
  const deltas = slots
    .map((slot) => slot.delta)
    .filter((delta) => typeof delta === "number");
  return {
    width,
    status: response?.status() ?? null,
    stage: {
      expected: stage,
      actual: {
        w: Number(measured.stage.w.toFixed(2)),
        h: Number(measured.stage.h.toFixed(2)),
      },
    },
    overflow: measured.scrollWidth > measured.clientWidth,
    maxDelta: deltas.length ? Math.max(...deltas) : null,
    slots,
  };
}

const desktop = await measure(1440, desktopSlots, { w: 640, h: 456 });
const mobile = await measure(390, mobileSlots, { w: 350, h: 706 });
await browser.close();

const report = { url, desktop, mobile };
writeFileSync(
  resolve(outDir, "museum-parity.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));

const failed =
  desktop.status !== 200 ||
  mobile.status !== 200 ||
  desktop.overflow ||
  mobile.overflow ||
  desktop.maxDelta === null ||
  mobile.maxDelta === null ||
  desktop.maxDelta > 1 ||
  mobile.maxDelta > 1;
if (failed) process.exitCode = 1;

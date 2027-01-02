#!/usr/bin/env node
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";

const root = resolve(new URL("..", import.meta.url).pathname);
const outDir = resolve(root, "src/assets/talks");
mkdirSync(outDir, { recursive: true });

const sources = `${readFileSync(resolve(root, "src/data/talks.ts"), "utf8")}`;
const youtubeIds = [
  ...new Set([...sources.matchAll(/host: "youtube", image: "([^"]+)"/g)].map((match) => match[1])),
];
const gitnation = [
  ...sources.matchAll(
    /href: "(https:\/\/gitnation\.com\/contents\/[^"]+)"[\s\S]*?host: "gitnation",\s*image: "([^"]+)"/g,
  ),
].map((match) => ({ href: match[1], image: match[2] }));

async function fetchBuffer(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "braydoncoyer.dev talk preview build" },
    redirect: "follow",
  });
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
}

async function youtubeThumb(id) {
  for (const quality of ["maxresdefault", "sddefault", "hqdefault"]) {
    const buffer = await fetchBuffer(`https://i.ytimg.com/vi/${id}/${quality}.jpg`);
    if (!buffer) continue;
    const meta = await sharp(buffer).metadata();
    if (!meta.width || !meta.height || meta.width < 200 || meta.height < 200) continue;
    return buffer;
  }
  return null;
}

async function gitnationThumb(href) {
  const html = await fetch(href, {
    headers: { "user-agent": "braydoncoyer.dev talk preview build" },
  }).then((response) => (response.ok ? response.text() : ""));
  const og =
    html.match(/property="og:image"\s+content="([^"]+)"/)?.[1] ||
    html.match(/content="([^"]+)"\s+property="og:image"/)?.[1];
  if (!og) return null;
  return fetchBuffer(og);
}

function isDarkRow(data, width, channels, y) {
  let dark = 0;
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * channels;
    if (data[i] < 18 && data[i + 1] < 18 && data[i + 2] < 18) dark += 1;
  }
  return dark / width > 0.92;
}

async function cropToSixteenNine(buffer) {
  const raw = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = raw.info;
  let top = 0;
  let bottom = height - 1;
  const sourceRatio = width / height;
  if (Math.abs(sourceRatio - 16 / 9) > 0.02) {
    while (top < height && isDarkRow(raw.data, width, channels, top)) top += 1;
    while (bottom > top && isDarkRow(raw.data, width, channels, bottom)) bottom -= 1;
    if (bottom - top < height * 0.4) {
      top = 0;
      bottom = height - 1;
    }
  }
  let left = 0;
  let right = width - 1;
  let cropWidth = right - left + 1;
  let cropHeight = bottom - top + 1;
  const targetRatio = 16 / 9;
  const ratio = cropWidth / cropHeight;
  if (ratio > targetRatio + 0.01) {
    cropWidth = Math.round(cropHeight * targetRatio);
    left = Math.round((width - cropWidth) / 2);
  } else if (ratio < targetRatio - 0.01) {
    cropHeight = Math.round(cropWidth / targetRatio);
    top += Math.round((bottom - top + 1 - cropHeight) / 2);
  }
  return sharp(buffer)
    .extract({
      left: Math.max(0, left),
      top: Math.max(0, top),
      width: Math.min(cropWidth, width - Math.max(0, left)),
      height: Math.min(cropHeight, height - Math.max(0, top)),
    })
    .jpeg({ quality: 86 })
    .toBuffer();
}

async function writeImage(key, loader) {
  const dest = resolve(outDir, `${key}.jpg`);
  try {
    const source = await loader();
    if (!source) throw new Error("empty");
    const cropped = await cropToSixteenNine(source);
    writeFileSync(dest, cropped);
    const meta = await sharp(cropped).metadata();
    console.log(`talk image ${key} ${meta.width}x${meta.height}`);
  } catch (error) {
    if (existsSync(dest)) {
      console.log(`talk image ${key} fetch failed, using committed file`);
      return;
    }
    console.log(`talk image ${key} fetch failed, preview dropped`);
  }
}

for (const id of youtubeIds) {
  await writeImage(id, () => youtubeThumb(id));
}
for (const item of gitnation) {
  await writeImage(item.image, () => gitnationThumb(item.href));
}

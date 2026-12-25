/**
 * Creates the small icons shown on /connections and /toolbox.
 * Run `npx tsx scripts/generate-thumbnails.ts` after adding or replacing a picture.
 * An image that has no thumbnail yet still works: the page falls back to the original.
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { softwareData } from "../app/data/toolbox";

const PUBLIC_DIR = path.join(__dirname, "../public");
const MANIFEST = path.join(__dirname, "../app/data/thumbnails.json");
const IMAGE = /\.(png|jpe?g|webp)$/i;

async function main() {
  const connections = (await fs.readdir(path.join(PUBLIC_DIR, "connections")))
    .filter((file) => IMAGE.test(file))
    .map((file) => `/connections/${file}`);

  // Three times the displayed size, so icons stay sharp on 3x screens.
  const groups = [
    { sources: connections, outDir: "/connections/thumbs", size: 56 * 3 },
    {
      sources: softwareData.map((item) => item.imgSrc),
      outDir: "/toolbox/thumbs",
      size: 40 * 3,
    },
  ];

  const manifest: Record<string, string> = {};
  const written = new Set<string>();

  for (const { sources, outDir, size } of groups) {
    await fs.mkdir(path.join(PUBLIC_DIR, outDir), { recursive: true });

    for (const source of [...sources].sort()) {
      const name = path
        .parse(source)
        .name.toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const output = `${outDir}/${name}.webp`;
      if (written.has(output)) throw new Error(`Two images map to ${output}`);
      written.add(output);

      // "fill" matches how the browser draws these images in a square box.
      await sharp(path.join(PUBLIC_DIR, source))
        .rotate()
        .resize(size, size, { fit: "fill" })
        .webp({ quality: 75 })
        .toFile(path.join(PUBLIC_DIR, output));
      manifest[source] = output;
    }
  }

  await fs.writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Wrote ${written.size} thumbnails`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

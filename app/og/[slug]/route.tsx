import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import path from "path";
import sharp from "sharp";
import { posts } from "#site/content";

// One social card per post, drawn at build time and served as a static file
// from /og/<slug>.jpg.
export const dynamic = "force-static";
export const dynamicParams = false;

const WIDTH = 1200;
const HEIGHT = 630;
const publicDir = path.join(process.cwd(), "public");

// Drafts are included because their pages are reachable and point here too.
export function generateStaticParams() {
  return posts.map((post) => ({ slug: `${post.slug}.jpg` }));
}

async function background(post: (typeof posts)[number]) {
  try {
    return await sharp(path.join(publicDir, "blog", post.imageName))
      .resize(WIDTH, HEIGHT, { fit: "cover" })
      .toBuffer();
  } catch (error) {
    // A missing or unreadable banner should not fail the whole build.
    if (!post.draft) {
      console.warn(`No usable banner for the ${post.slug} card:`, error);
    }
    return sharp({
      create: { width: WIDTH, height: HEIGHT, channels: 3, background: "blue" },
    })
      .png()
      .toBuffer();
  }
}

// Only the title goes through ImageResponse. sharp handles the photo and the
// gradient, which is several times cheaper than drawing them as SVG images.
async function drawTitle(title: string) {
  const image = new ImageResponse(
    (
      // The parent's fontSize sets the h1's default margins, and so where the
      // title sits.
      <div
        style={{
          fontSize: 128,
          width: "100%",
          height: "100%",
          display: "flex",
          textAlign: "left",
          position: "relative",
        }}
      >
        <h1
          style={{
            position: "absolute",
            bottom: -48,
            left: 0,
            paddingLeft: 88,
            width: "100%",
            color: "white",
            fontSize: 60,
            lineHeight: 1.2,
            maxWidth: 896,
          }}
        >
          {title}
        </h1>
      </div>
    ),
    { width: WIDTH, height: HEIGHT },
  );
  return Buffer.from(await image.arrayBuffer());
}

async function titleLayer(title: string) {
  try {
    return await drawTitle(title);
  } catch (error) {
    // Emoji are downloaded while drawing. If that fails, leave them out rather
    // than fail the build.
    console.warn(`Drawing "${title}" without emoji:`, error);
    return drawTitle(
      title.replace(
        /[\p{Extended_Pictographic}\p{Regional_Indicator}\u200d\ufe0f\u20e3]/gu,
        "",
      ),
    );
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const post = posts.find((post) => `${post.slug}.jpg` === slug);
  if (!post) notFound();

  const [photo, title] = await Promise.all([
    background(post),
    titleLayer(post.title),
  ]);
  const card = await sharp(photo)
    .composite([
      { input: path.join(publicDir, "braydoncoyer_og_overlay.png") },
      { input: title },
    ])
    .jpeg({ quality: 82 })
    .toBuffer();

  return new Response(new Uint8Array(card), {
    headers: { "Content-Type": "image/jpeg" },
  });
}

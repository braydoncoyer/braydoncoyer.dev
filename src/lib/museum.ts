import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "astro/zod";

export const MUSEUM_ORIGIN = "https://museum.braydoncoyer.dev";
export const MUSEUM_CONVEX_QUERY =
  "https://dependable-mongoose-478.convex.cloud/api/query";
export const MUSEUM_SLOT_COUNT = 8;
export const MUSEUM_FETCH_TIMEOUT_MS = 5000;

const snapshotPath = resolve(process.cwd(), "src/data/museum-snapshot.json");

const convexArtifactSchema = z.object({
  slug: z.string().min(1),
  kind: z.enum(["photograph", "print", "object", "card"]),
  title: z.string().min(1),
  artifactUrl: z.url().nullable().optional(),
  artifactWidth: z.number().positive().nullable().optional(),
  artifactHeight: z.number().positive().nullable().optional(),
  capturedAt: z.number().nullable().optional(),
  publishedAt: z.number().nullable().optional(),
});

const convexEnvelopeSchema = z.object({
  status: z.literal("success"),
  value: z.array(convexArtifactSchema),
});

export const museumArtifactSchema = z.object({
  rank: z.number().int().min(0).max(MUSEUM_SLOT_COUNT - 1),
  slug: z.string().min(1),
  title: z.string().min(1),
  kind: z.enum(["photograph", "object"]),
  artifactUrl: z.url(),
  artifactWidth: z.number().int().positive(),
  artifactHeight: z.number().int().positive(),
  capturedAt: z.number(),
  publishedAt: z.number().nullable(),
});

export type MuseumArtifact = z.infer<typeof museumArtifactSchema>;

type ConvexArtifact = z.infer<typeof convexArtifactSchema>;

export type MuseumLogger = {
  warn: (message: string) => void;
};

function artworkTime(artifact: ConvexArtifact): number {
  return artifact.publishedAt ?? artifact.capturedAt ?? 0;
}

function hasArtwork(
  artifact: ConvexArtifact,
): artifact is ConvexArtifact & {
  kind: "photograph" | "object";
  artifactUrl: string;
  artifactWidth: number;
  artifactHeight: number;
} {
  return (
    (artifact.kind === "photograph" || artifact.kind === "object") &&
    typeof artifact.artifactUrl === "string" &&
    typeof artifact.artifactWidth === "number" &&
    typeof artifact.artifactHeight === "number"
  );
}

export function selectMuseumArtifacts(
  artifacts: ConvexArtifact[],
): MuseumArtifact[] {
  return artifacts
    .filter(hasArtwork)
    .sort((a, b) => artworkTime(b) - artworkTime(a))
    .slice(0, MUSEUM_SLOT_COUNT)
    .map((artifact, rank) =>
      museumArtifactSchema.parse({
        rank,
        slug: artifact.slug,
        title: artifact.title,
        kind: artifact.kind,
        artifactUrl: artifact.artifactUrl,
        artifactWidth: Math.round(artifact.artifactWidth),
        artifactHeight: Math.round(artifact.artifactHeight),
        capturedAt: artifact.capturedAt ?? 0,
        publishedAt: artifact.publishedAt ?? null,
      }),
    );
}

export function parseMuseumSnapshot(raw: unknown): MuseumArtifact[] {
  return z.array(museumArtifactSchema).parse(raw);
}

export function readMuseumSnapshot(): MuseumArtifact[] {
  return parseMuseumSnapshot(JSON.parse(readFileSync(snapshotPath, "utf8")));
}

export async function fetchPublishedArtifacts(
  endpoint = process.env.MUSEUM_CONVEX_URL || MUSEUM_CONVEX_QUERY,
): Promise<ConvexArtifact[]> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      path: "artifacts:listPublished",
      args: {},
      format: "json",
    }),
    signal: AbortSignal.timeout(MUSEUM_FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Museum query HTTP ${response.status}`);
  }
  const envelope = convexEnvelopeSchema.parse(await response.json());
  return envelope.value;
}

export async function loadMuseumArtifacts(
  logger?: MuseumLogger,
): Promise<MuseumArtifact[]> {
  try {
    return selectMuseumArtifacts(await fetchPublishedArtifacts());
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logger?.warn(`Museum fetch failed, using snapshot. ${reason}`);
    return readMuseumSnapshot();
  }
}

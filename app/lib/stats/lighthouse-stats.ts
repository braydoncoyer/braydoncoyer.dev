"use server";

import { cachedStat } from "./cached-stat";
import type { LighthouseScores, LighthouseStats } from "./types";

const SITE_URL = "https://www.braydoncoyer.dev";

const REVALIDATE_SECONDS = 2592000; // Every 30 days
// A run can take tens of seconds. Stay below the 60 seconds that a build gives
// each page.
const TIMEOUT_MS = 50_000;

interface PageSpeedResponse {
  lighthouseResult?: {
    categories?: {
      performance?: { score: number | null };
      accessibility?: { score: number | null };
      "best-practices"?: { score: number | null };
      seo?: { score: number | null };
    };
    fetchTime?: string;
  };
}

async function fetchLighthouseScores(
  strategy: "mobile" | "desktop"
): Promise<LighthouseScores> {
  const apiUrl = new URL(
    "https://www.googleapis.com/pagespeedonline/v5/runPagespeed"
  );
  apiUrl.searchParams.set("url", SITE_URL);
  apiUrl.searchParams.set("strategy", strategy);

  // API expects multiple category params, not comma-separated
  const categories = ["performance", "accessibility", "best-practices", "seo"];
  categories.forEach((cat) => apiUrl.searchParams.append("category", cat));

  // Add API key if available (increases quota from 25/day to 25,000/day)
  const apiKey = process.env.PAGESPEED_API_KEY;
  if (apiKey) {
    apiUrl.searchParams.set("key", apiKey);
  }

  const response = await fetch(apiUrl.toString(), {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? "PageSpeed API quota exceeded. Set PAGESPEED_API_KEY for higher limits."
        : `PageSpeed API responded with ${response.status}`,
    );
  }

  const data: PageSpeedResponse = await response.json();
  const results = data.lighthouseResult?.categories;

  // A category that failed to run has no score
  const getScore = (category: keyof NonNullable<typeof results>) => {
    const score = results?.[category]?.score;
    if (typeof score !== "number") {
      throw new Error(`No ${category} score in the PageSpeed response`);
    }
    return Math.round(score * 100);
  };

  return {
    performance: getScore("performance"),
    accessibility: getScore("accessibility"),
    bestPractices: getScore("best-practices"),
    seo: getScore("seo"),
    fetchedAt: data.lighthouseResult?.fetchTime ?? new Date().toISOString(),
  };
}

const getMobileScores = cachedStat(
  "lighthouse-mobile",
  () => fetchLighthouseScores("mobile"),
  REVALIDATE_SECONDS,
);

const getDesktopScores = cachedStat(
  "lighthouse-desktop",
  () => fetchLighthouseScores("desktop"),
  REVALIDATE_SECONDS,
);

export async function getLighthouseStats(): Promise<LighthouseStats> {
  const [mobile, desktop] = await Promise.all([
    getMobileScores(),
    getDesktopScores(),
  ]);

  return { mobile, desktop };
}

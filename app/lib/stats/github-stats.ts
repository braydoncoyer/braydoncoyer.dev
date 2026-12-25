"use server";

import { cachedStat } from "./cached-stat";
import type { GitHubStats, ContributionData } from "./types";

const GITHUB_REPO = "braydoncoyer/braydoncoyer.dev";
const GITHUB_USERNAME = "braydoncoyer";

const REVALIDATE_SECONDS = 86400; // Every 24 hours
const TIMEOUT_MS = 10_000;

async function fetchGitHub(path: string, init?: { method: "POST"; body: string }) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN not set");

  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`GitHub responded with ${response.status} for ${path}`);
  }

  return response;
}

const getRepo = cachedStat(
  "github-repo",
  async () => {
    const response = await fetchGitHub(`/repos/${GITHUB_REPO}`);
    const repo = await response.json();

    if (
      typeof repo.stargazers_count !== "number" ||
      typeof repo.forks_count !== "number"
    ) {
      throw new Error("No star or fork count in the GitHub response");
    }

    return {
      stars: repo.stargazers_count as number,
      forks: repo.forks_count as number,
    };
  },
  REVALIDATE_SECONDS,
);

// The commit count is the number of the last page with one commit per page
const getCommits = cachedStat(
  "github-commits",
  async () => {
    const response = await fetchGitHub(
      `/repos/${GITHUB_REPO}/commits?per_page=1`,
    );
    const linkHeader = response.headers.get("Link");

    if (linkHeader) {
      const match = linkHeader.match(/page=(\d+)>; rel="last"/);
      if (!match) throw new Error("No last page in the GitHub Link header");
      return parseInt(match[1], 10);
    }

    // If no pagination, there's only one page
    const commits = await response.json();
    if (!Array.isArray(commits)) throw new Error("No commits from GitHub");
    return commits.length;
  },
  REVALIDATE_SECONDS,
);

const getContributions = cachedStat(
  "github-contributions",
  async (): Promise<ContributionData> => {
    // Calculate rolling 365-day window ending today
    const today = new Date();
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

    const query = `
    query {
      user(login: "${GITHUB_USERNAME}") {
        contributionsCollection(from: "${oneYearAgo.toISOString()}", to: "${today.toISOString()}") {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
      }
    }
  `;

    const response = await fetchGitHub("/graphql", {
      method: "POST",
      body: JSON.stringify({ query }),
    });
    const data = await response.json();
    const calendar =
      data?.data?.user?.contributionsCollection?.contributionCalendar;

    if (!calendar) throw new Error("No contributions in the GitHub response");

    return {
      totalContributions: calendar.totalContributions,
      weeks: calendar.weeks,
    };
  },
  REVALIDATE_SECONDS,
);

export async function getGitHubStats(): Promise<GitHubStats> {
  const [repo, commits, contributions] = await Promise.all([
    getRepo(),
    getCommits(),
    getContributions(),
  ]);

  return {
    stars: repo?.stars ?? null,
    forks: repo?.forks ?? null,
    commits,
    contributions,
  };
}

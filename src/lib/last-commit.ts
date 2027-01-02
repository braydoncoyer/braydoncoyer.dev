import { execFileSync } from "node:child_process";
import type { LastCommit } from "./now";

const REPO = "https://github.com/braydoncoyer/braydoncoyer.dev";
const GITHUB_COMMIT =
  "https://api.github.com/repos/braydoncoyer/braydoncoyer.dev/commits";

type DiffStats = {
  additions: number;
  deletions: number;
};

export async function resolveLastCommit(): Promise<LastCommit | null> {
  const fromGit = await readGitHead();
  if (fromGit) return fromGit;

  const sha = process.env.WORKERS_CI_COMMIT_SHA?.trim();
  if (!sha) return null;
  return commitFromGithub(sha);
}

async function readGitHead(): Promise<LastCommit | null> {
  try {
    const sha = git(["rev-parse", "HEAD"]);
    const committedAt = git(["log", "-1", "--format=%cI"]);
    if (!sha) return null;
    return commitFromSha(sha, committedAt || null, await readDiffStats(sha));
  } catch {
    return null;
  }
}

async function readDiffStats(sha: string): Promise<DiffStats | null> {
  if (gitParentPresent()) return readGitStats(sha);
  const body = await githubCommit(sha);
  return parseGithubStats(body?.stats);
}

function gitParentPresent(): boolean {
  try {
    git(["rev-parse", "--verify", "HEAD^"]);
    return true;
  } catch {
    return false;
  }
}

function readGitStats(sha: string): DiffStats | null {
  try {
    return parseShortstat(git(["show", "--shortstat", "--format=", sha]));
  } catch {
    return null;
  }
}

function git(args: string[]): string {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

function commitFromSha(
  sha: string,
  committedAt: string | null,
  stats: DiffStats | null,
): LastCommit {
  return {
    sha,
    shortSha: sha.slice(0, 7),
    committedAt,
    href: `${REPO}/commit/${sha}`,
    additions: stats?.additions ?? null,
    deletions: stats?.deletions ?? null,
  };
}

async function commitFromGithub(sha: string): Promise<LastCommit> {
  const body = await githubCommit(sha);
  return commitFromSha(
    sha,
    body?.commit?.committer?.date ?? null,
    parseGithubStats(body?.stats),
  );
}

async function githubCommit(sha: string): Promise<{
  commit?: { committer?: { date?: string } };
  stats?: unknown;
} | null> {
  try {
    const response = await fetch(`${GITHUB_COMMIT}/${sha}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "braydoncoyer.dev",
      },
    });
    if (!response.ok) return null;
    return (await response.json()) as {
      commit?: { committer?: { date?: string } };
      stats?: unknown;
    };
  } catch {
    return null;
  }
}

function parseShortstat(text: string): DiffStats | null {
  if (!/\bfiles? changed\b/.test(text)) return null;
  return {
    additions: countFromShortstat(text, /(\d+) insertions?\(\+\)/),
    deletions: countFromShortstat(text, /(\d+) deletions?\(-\)/),
  };
}

function parseGithubStats(value: unknown): DiffStats | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const additions = wholeCount(row.additions);
  const deletions = wholeCount(row.deletions);
  if (additions == null || deletions == null) return null;
  return { additions, deletions };
}

function countFromShortstat(text: string, pattern: RegExp): number {
  const match = text.match(pattern);
  return match ? Number(match[1]) : 0;
}

function wholeCount(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : null;
}

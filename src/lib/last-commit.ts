import { execFileSync } from "node:child_process";
import type { LastCommit } from "./now";

const REPO = "https://github.com/braydoncoyer/braydoncoyer.dev";

export async function resolveLastCommit(): Promise<LastCommit | null> {
  const fromGit = readGitHead();
  if (fromGit) return fromGit;

  const sha = process.env.WORKERS_CI_COMMIT_SHA?.trim();
  if (!sha) return null;
  return commitFromSha(sha, await githubCommittedAt(sha));
}

function readGitHead(): LastCommit | null {
  try {
    const sha = git(["rev-parse", "HEAD"]);
    const committedAt = git(["log", "-1", "--format=%cI"]);
    if (!sha) return null;
    return commitFromSha(sha, committedAt || null);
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

function commitFromSha(sha: string, committedAt: string | null): LastCommit {
  return {
    sha,
    shortSha: sha.slice(0, 7),
    committedAt,
    href: `${REPO}/commit/${sha}`,
  };
}

async function githubCommittedAt(sha: string): Promise<string | null> {
  try {
    const response = await fetch(
      `https://api.github.com/repos/braydoncoyer/braydoncoyer.dev/commits/${sha}`,
      { headers: { Accept: "application/vnd.github+json", "User-Agent": "braydoncoyer.dev" } },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as {
      commit?: { committer?: { date?: string } };
    };
    return body.commit?.committer?.date ?? null;
  } catch {
    return null;
  }
}

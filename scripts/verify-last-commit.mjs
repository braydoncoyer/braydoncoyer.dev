#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = resolve(new URL("..", import.meta.url).pathname);
const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function git(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function parseShortstat(text) {
  const additions = text.match(/(\d+) insertions?\(\+\)/);
  const deletions = text.match(/(\d+) deletions?\(-\)/);
  return {
    additions: additions ? Number(additions[1]) : 0,
    deletions: deletions ? Number(deletions[1]) : 0,
  };
}

async function resolveIn(cwd) {
  const previous = process.cwd();
  process.chdir(cwd);
  try {
    const { resolveLastCommit } = await import(
      pathToFileURL(join(ROOT, "src/lib/last-commit.ts")).href
    );
    return await resolveLastCommit();
  } finally {
    process.chdir(previous);
  }
}

function parentDiff(cwd, sha = "HEAD") {
  try {
    git(cwd, ["rev-parse", "--verify", `${sha}^`]);
  } catch {
    return null;
  }
  return parseShortstat(git(cwd, ["show", "--shortstat", "--format=", sha]));
}

const cloneDir = mkdtempSync(join(tmpdir(), "last-commit-shallow-"));
try {
  execFileSync("git", ["clone", "--depth", "1", `file://${ROOT}`, cloneDir], {
    stdio: ["ignore", "pipe", "pipe"],
  });

  const sha = git(cloneDir, ["rev-parse", "HEAD"]);
  const shallow = git(cloneDir, ["rev-parse", "--is-shallow-repository"]);
  assert(shallow === "true", `clone is shallow, got ${shallow}`);

  let parentPresent = true;
  try {
    git(cloneDir, ["rev-parse", "--verify", "HEAD^"]);
  } catch {
    parentPresent = false;
  }
  assert(!parentPresent, "depth-1 clone is missing HEAD^");

  const wholeTree = parseShortstat(
    git(cloneDir, ["show", "--shortstat", "--format=", "HEAD"]),
  );
  const expected = parentDiff(ROOT, sha);
  assert(expected, `source repo can diff ${sha} against its parent`);

  const resolved = await resolveIn(cloneDir);
  assert(resolved, "resolveLastCommit returned a commit in the shallow clone");
  assert(resolved?.sha === sha, `resolved sha ${resolved?.sha} matches ${sha}`);

  console.log(
    JSON.stringify(
      {
        sha,
        wholeTree,
        expected,
        resolved: resolved
          ? { additions: resolved.additions, deletions: resolved.deletions }
          : null,
      },
      null,
      2,
    ),
  );

  if (expected && resolved) {
    assert(
      resolved.additions === expected.additions &&
        resolved.deletions === expected.deletions,
      `shallow clone counts +${resolved.additions} −${resolved.deletions} match parent diff +${expected.additions} −${expected.deletions}`,
    );
    assert(
      resolved.additions !== wholeTree.additions ||
        resolved.deletions !== wholeTree.deletions,
      `shallow clone counts are the parent diff, not the whole tree +${wholeTree.additions} −${wholeTree.deletions}`,
    );
  }

  const full = await resolveIn(ROOT);
  const fullExpected = parentDiff(ROOT);
  if (full && fullExpected) {
    assert(
      full.additions === fullExpected.additions &&
        full.deletions === fullExpected.deletions,
      `full repo counts +${full.additions} −${full.deletions} match parent diff +${fullExpected.additions} −${fullExpected.deletions}`,
    );
  }
} finally {
  rmSync(cloneDir, { recursive: true, force: true });
}

if (failures.length) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  process.exit(1);
}

console.log("verify-last-commit: ok");

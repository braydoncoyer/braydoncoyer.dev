#!/usr/bin/env node
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  chicagoMonth,
  mergeMonthVisits,
  monthWindow,
  monthsToRefresh,
  parseVisitsRecord,
  parseVisitsResponse,
  previousMonth,
  visitsLine,
  yearVisits,
} from "../src/lib/visits.ts";

const PORT = 8788;
const MOCK_PORT = 8799;
const ROOT = new URL("..", import.meta.url).pathname;
const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function graphqlOk(visits) {
  return {
    data: {
      viewer: {
        accounts: [
          {
            rumPageloadEventsAdaptiveGroups: [
              {
                count: visits * 2,
                sum: { visits },
                avg: { sampleInterval: 1 },
              },
            ],
          },
        ],
      },
    },
    errors: null,
  };
}

function runUnitChecks() {
  const jan1 = new Date("2027-01-01T06:00:00.000Z");
  const dec31 = new Date("2027-01-01T05:59:59.000Z");
  assert(chicagoMonth(jan1) === "2027-01", "Chicago January starts at 06:00Z in winter");
  assert(chicagoMonth(dec31) === "2026-12", "Chicago December holds until 06:00Z on Jan 1");
  assert(previousMonth("2027-01") === "2026-12", "previousMonth rolls the year");
  assert(
    JSON.stringify(monthsToRefresh(jan1)) === JSON.stringify(["2026-12", "2027-01"]),
    "first days refresh previous and current month",
  );
  assert(
    JSON.stringify(monthsToRefresh(new Date("2027-01-04T18:00:00.000Z"))) ===
      JSON.stringify(["2027-01"]),
    "after settle days only the current month refreshes",
  );

  const january = monthWindow("2027-01");
  assert(january.start === "2027-01-01T06:00:00.000Z", `January start ${january.start}`);
  assert(january.end === "2027-02-01T06:00:00.000Z", `January end ${january.end}`);
  const july = monthWindow("2026-07");
  assert(july.start === "2026-07-01T05:00:00.000Z", `July start ${july.start}`);

  const parsed = parseVisitsResponse(graphqlOk(24983));
  assert(parsed === 24983, "parseVisitsResponse reads sum.visits");
  let threw = false;
  try {
    parseVisitsResponse({ errors: [{ message: "not authorized" }], data: null });
  } catch {
    threw = true;
  }
  assert(threw, "parseVisitsResponse rejects GraphQL errors");
  let emptyThrew = false;
  try {
    parseVisitsResponse({
      data: { viewer: { accounts: [{ rumPageloadEventsAdaptiveGroups: [] }] } },
      errors: null,
    });
  } catch {
    emptyThrew = true;
  }
  assert(emptyThrew, "parseVisitsResponse rejects an empty GraphQL group list");

  let record = mergeMonthVisits(null, "2026-11", 10000, new Date("2026-11-15T12:00:00Z"));
  record = mergeMonthVisits(record, "2026-12", 20000, new Date("2026-12-15T12:00:00Z"));
  record = mergeMonthVisits(record, "2027-01", 24983, jan1);
  record = mergeMonthVisits(record, "2027-01", 24983, jan1);
  assert(record.months["2027-01"] === 24983, "idempotent merge keeps the same January total");
  assert(yearVisits(record, "2027") === 24983, "year sum ignores prior-year months");
  record = mergeMonthVisits(record, "2027-02", 1000, new Date("2027-02-02T12:00:00Z"));
  assert(yearVisits(record, "2027") === 25983, "year sum adds later months");
  assert(
    visitsLine(record, new Date("2027-02-02T12:00:00Z")) ===
      "1,000 visitors this month / 25,983 this year",
    "visitsLine formats thousands separators",
  );
  assert(visitsLine(null, jan1) === null, "visitsLine hides when there is no record");
  assert(parseVisitsRecord({ months: { "2027-01": 1 }, updatedAt: jan1.toISOString() }), "parse accepts a valid record");
  assert(parseVisitsRecord({ months: { jan: 1 }, updatedAt: jan1.toISOString() }) === null, "parse rejects bad month keys");
}

function startMock(state) {
  const server = createServer(async (req, res) => {
    if (req.method !== "POST") {
      res.writeHead(405);
      res.end();
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    state.requests.push(body);
    if (state.mode === "error") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: null, errors: [{ message: "quota exceeded" }] }));
      return;
    }
    const start = body.variables?.start ?? "";
    const visits = state.visitsByStart[start] ?? 0;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(graphqlOk(visits)));
  });
  return new Promise((resolve) => {
    server.listen(MOCK_PORT, "127.0.0.1", () => resolve(server));
  });
}

function waitFor(url, tries = 60) {
  return new Promise((resolve, reject) => {
    const attempt = async (left) => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
        if (response.ok || response.status === 404) {
          resolve();
          return;
        }
      } catch {}
      if (left <= 0) {
        reject(new Error(`timed out waiting for ${url}`));
        return;
      }
      setTimeout(() => attempt(left - 1), 500);
    };
    attempt(tries);
  });
}

async function kvGet(persist, key) {
  const result = await run("npx", [
    "wrangler",
    "kv",
    "key",
    "get",
    key,
    "--binding",
    "NOW",
    "--local",
    "--persist-to",
    persist,
  ]);
  const text = `${result.stdout}\n${result.stderr}`.trim();
  if (
    result.code !== 0 ||
    !result.stdout.trim() ||
    result.stdout.trim() === "null" ||
    /value not found/i.test(text)
  ) {
    return null;
  }
  return result.stdout.trim();
}

async function kvPut(persist, key, value) {
  const result = await run("npx", [
    "wrangler",
    "kv",
    "key",
    "put",
    key,
    value,
    "--binding",
    "NOW",
    "--local",
    "--persist-to",
    persist,
  ]);
  if (result.code !== 0) {
    throw new Error(`kv put failed: ${result.stderr}`);
  }
}

function parseKv(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function run(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: ROOT,
      env: { ...process.env, ...options.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

async function scheduled(time) {
  const paths = ["/__scheduled", "/cdn-cgi/local/scheduled"];
  let last = { status: 0, text: "", path: "" };
  for (const path of paths) {
    const url = new URL(`http://127.0.0.1:${PORT}${path}`);
    url.searchParams.set("cron", "0 * * * *");
    if (time) url.searchParams.set("time", String(time));
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const text = await response.text();
    last = { status: response.status, text, path };
    if (response.ok && text.trim() === "ok") return last;
  }
  return last;
}

async function footerHtml() {
  const home = await fetch(`http://127.0.0.1:${PORT}/`, {
    signal: AbortSignal.timeout(10000),
  });
  const html = await home.text();
  const island = html.match(/\/_server-islands\/FooterLive\?[^"' ]+/);
  if (!island) return { home: html, island: "" };
  const path = island[0].replaceAll("&amp;", "&");
  const response = await fetch(`http://127.0.0.1:${PORT}${path}`, {
    signal: AbortSignal.timeout(10000),
  });
  return { home: html, island: await response.text() };
}

function startWrangler(persist) {
  const child = spawn(
    process.execPath,
    [
      join(ROOT, "node_modules/wrangler/wrangler-dist/cli.js"),
      "dev",
      "--local",
      "--test-scheduled",
      "--ip",
      "127.0.0.1",
      "--port",
      String(PORT),
      "--persist-to",
      persist,
      "--show-interactive-dev-session",
      "false",
    ],
    {
      cwd: ROOT,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    },
  );
  let log = "";
  child.stdout.on("data", (chunk) => {
    log += chunk;
  });
  child.stderr.on("data", (chunk) => {
    log += chunk;
  });
  return {
    child,
    log: () => log,
    async stop() {
      if (child.pid) {
        try {
          process.kill(-child.pid, "SIGTERM");
        } catch {
          child.kill("SIGTERM");
        }
      }
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          if (child.pid) {
            try {
              process.kill(-child.pid, "SIGKILL");
            } catch {
              child.kill("SIGKILL");
            }
          }
          resolve();
        }, 5000);
        child.on("close", () => {
          clearTimeout(timer);
          resolve();
        });
      });
    },
  };
}

async function main() {
  runUnitChecks();

  const persist = mkdtempSync(join(tmpdir(), "visits-"));
  const mockState = {
    mode: "ok",
    requests: [],
    visitsByStart: {
      "2026-12-01T06:00:00.000Z": 75889,
      "2027-01-01T06:00:00.000Z": 24983,
      "2027-02-01T06:00:00.000Z": 1000,
    },
  };
  const mock = await startMock(mockState);

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  await kvPut(
    persist,
    "now",
    JSON.stringify({
      caloriesToday: 983,
      lastActivity: { name: "pickleball", endedAt: "2027-01-01T18:00:00.000Z" },
      sleepHours: 5.3,
      sleepScore: 52,
      updatedAt: new Date().toISOString(),
      date: today,
    }),
  );

  writeFileSync(
    join(ROOT, ".dev.vars"),
    `HEALTH_INGEST_TOKEN=local-health\nCF_ANALYTICS_GRAPHQL_URL=http://127.0.0.1:${MOCK_PORT}/graphql\n`,
  );

  let wrangler = startWrangler(persist);

  try {
    await waitFor(`http://127.0.0.1:${PORT}/`);

    const missing = await scheduled(Date.parse("2027-01-01T12:00:00Z"));
    assert(
      missing.status === 200 && missing.text.trim() === "ok",
      `missing secret scheduled ${missing.path} ${missing.status} ${missing.text}`,
    );
    const hidden = await footerHtml();
    assert(!hidden.island.includes("visitors this month"), "footer hides visitors when KV is empty");
    assert(hidden.island.includes("calories burned today"), "health lines still render without visits");
    await wrangler.stop();
    assert((await kvGet(persist, "visits")) === null, "missing secret leaves visits KV empty");

    writeFileSync(
      join(ROOT, ".dev.vars"),
      `HEALTH_INGEST_TOKEN=local-health\nCF_ANALYTICS_API_TOKEN=local-test-token\nCF_ANALYTICS_GRAPHQL_URL=http://127.0.0.1:${MOCK_PORT}/graphql\n`,
    );

    wrangler = startWrangler(persist);
    await waitFor(`http://127.0.0.1:${PORT}/`);
    mockState.requests = [];
    const ok = await scheduled(Date.parse("2027-01-01T12:00:00Z"));
    assert(ok.status === 200 && ok.text.trim() === "ok", `happy path scheduled ${ok.path} ${ok.status} ${ok.text}`);
    const shown = await footerHtml();
    assert(
      shown.island.includes("24,983 visitors this month / 24,983 this year"),
      `footer line ${shown.island}`,
    );
    assert(shown.island.includes("calories burned today"), "health lines remain after visits write");
    await wrangler.stop();
    const stored = parseVisitsRecord(parseKv((await kvGet(persist, "visits"))));
    assert(stored?.months["2026-12"] === 75889, `December stored ${JSON.stringify(stored)}`);
    assert(stored?.months["2027-01"] === 24983, `January stored ${JSON.stringify(stored)}`);

    wrangler = startWrangler(persist);
    await waitFor(`http://127.0.0.1:${PORT}/`);
    const again = await scheduled(Date.parse("2027-01-01T13:00:00Z"));
    assert(again.status === 200 && again.text.trim() === "ok", "second cron succeeds");
    await wrangler.stop();
    const againStored = parseVisitsRecord(parseKv((await kvGet(persist, "visits"))));
    assert(againStored?.months["2027-01"] === 24983, "second cron stays idempotent");

    mockState.mode = "error";
    wrangler = startWrangler(persist);
    await waitFor(`http://127.0.0.1:${PORT}/`);
    const failed = await scheduled(Date.parse("2027-01-04T18:00:00Z"));
    assert(failed.status === 200 && failed.text.trim() === "ok", "GraphQL error still exits cleanly");
    await wrangler.stop();
    const kept = parseVisitsRecord(parseKv((await kvGet(persist, "visits"))));
    assert(kept?.months["2027-01"] === 24983, "GraphQL error keeps existing KV");
    assert(kept?.months["2026-12"] === 75889, "GraphQL error keeps prior months");

    mockState.mode = "ok";
    wrangler = startWrangler(persist);
    await waitFor(`http://127.0.0.1:${PORT}/`);
    const rollover = await scheduled(Date.parse("2027-02-02T18:00:00Z"));
    assert(rollover.status === 200 && rollover.text.trim() === "ok", "month rollover cron succeeds");
    await wrangler.stop();
    const rolled = parseVisitsRecord(parseKv((await kvGet(persist, "visits"))));
    assert(rolled?.months["2027-01"] === 24983, "rollover keeps January");
    assert(rolled?.months["2027-02"] === 1000, `February stored ${JSON.stringify(rolled)}`);
    assert(yearVisits(rolled, "2027") === 25983, "year sum after rollover");
  } catch (error) {
    failures.push(error instanceof Error ? error.message : String(error));
    failures.push(wrangler.log().slice(-2000));
    await wrangler.stop().catch(() => {});
  } finally {
    mock.close();
    rmSync(persist, { recursive: true, force: true });
    rmSync(join(ROOT, ".dev.vars"), { force: true });
  }

  if (failures.length) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log("verify-visits: ok");
}

await main();

import type { APIRoute } from "astro";
import { bearerToken, tokensMatch } from "../../lib/health-auth";
import {
  MAX_INGEST_BYTES,
  NOW_KEY,
  mergeNow,
  parseHealthPayload,
  parseNowRecord,
} from "../../lib/now";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const { env } = await import("cloudflare:workers");
  const secret = env.HEALTH_INGEST_TOKEN;
  if (!secret) {
    return json({ error: "ingest token is not configured" }, 503);
  }

  const token = bearerToken(request.headers.get("Authorization"));
  if (!token || !(await tokensMatch(token, secret))) {
    return json({ error: "unauthorized" }, 401);
  }

  const length = Number(request.headers.get("Content-Length") ?? "0");
  if (length > MAX_INGEST_BYTES) {
    return json({ error: "payload too large" }, 413);
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return json({ error: "could not read body" }, 400);
  }
  if (raw.length > MAX_INGEST_BYTES) {
    return json({ error: "payload too large" }, 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "invalid JSON" }, 400);
  }

  const when = new Date();
  const patch = parseHealthPayload(body, when);
  if ("error" in patch) {
    return json({ error: patch.error }, 400);
  }

  const current = parseNowRecord(await env.NOW.get(NOW_KEY, "json"));
  const next = mergeNow(current, patch, when);
  await env.NOW.put(NOW_KEY, JSON.stringify(next));
  return json({ ok: true, record: next }, 200);
};

export const GET: APIRoute = () => json({ error: "method not allowed" }, 405);

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

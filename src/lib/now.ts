export const NOW_KEY = "now";
export const CHICAGO = "America/Chicago";
export const STALE_MS = 36 * 60 * 60 * 1000;
export const MAX_INGEST_BYTES = 1_000_000;

export type LastActivity = {
  name: string;
  endedAt: string;
};

export type NowRecord = {
  caloriesToday: number | null;
  lastActivity: LastActivity | null;
  sleepHours: number | null;
  sleepScore: number | null;
  updatedAt: string;
  date: string;
};

export type LastCommit = {
  sha: string;
  shortSha: string;
  committedAt: string | null;
  href: string;
  additions: number | null;
  deletions: number | null;
};

export type NowPatch = {
  caloriesToday?: number;
  lastActivity?: LastActivity;
  sleepHours?: number;
  sleepScore?: number | null;
  date?: string;
};

const HAE_DATE =
  /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}:\d{2}))?\s*(Z|[+-]\d{2}:?\d{2})?$/;

export function chicagoDay(when: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CHICAGO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(when);
}

export function parseHaeDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const match = value.trim().match(HAE_DATE);
  if (!match) {
    const fallback = new Date(value);
    return Number.isNaN(fallback.valueOf()) ? null : fallback;
  }
  const [, day, time, zone] = match;
  if (!time) {
    const noon = new Date(`${day}T12:00:00Z`);
    return Number.isNaN(noon.valueOf()) ? null : noon;
  }
  let offset = zone ?? "Z";
  if (offset !== "Z" && !offset.includes(":")) {
    offset = `${offset.slice(0, 3)}:${offset.slice(3)}`;
  }
  const parsed = new Date(`${day}T${time}${offset}`);
  return Number.isNaN(parsed.valueOf()) ? null : parsed;
}

export function emptyNow(when: Date): NowRecord {
  return {
    caloriesToday: null,
    lastActivity: null,
    sleepHours: null,
    sleepScore: null,
    updatedAt: when.toISOString(),
    date: chicagoDay(when),
  };
}

export function parseNowRecord(value: unknown): NowRecord | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.updatedAt !== "string" || typeof row.date !== "string") {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return null;
  const lastActivity = parseLastActivity(row.lastActivity);
  if (row.lastActivity != null && !lastActivity) return null;
  return {
    caloriesToday: finiteOrNull(row.caloriesToday),
    lastActivity,
    sleepHours: finiteOrNull(row.sleepHours),
    sleepScore: finiteOrNull(row.sleepScore),
    updatedAt: row.updatedAt,
    date: row.date,
  };
}

export function mergeNow(
  current: NowRecord | null,
  patch: NowPatch,
  when: Date,
): NowRecord {
  const base = current ?? emptyNow(when);
  return {
    caloriesToday:
      patch.caloriesToday !== undefined ? patch.caloriesToday : base.caloriesToday,
    lastActivity:
      patch.lastActivity !== undefined ? patch.lastActivity : base.lastActivity,
    sleepHours:
      patch.sleepHours !== undefined ? patch.sleepHours : base.sleepHours,
    sleepScore:
      patch.sleepScore !== undefined ? patch.sleepScore : base.sleepScore,
    updatedAt: when.toISOString(),
    date:
      patch.date ??
      (patch.caloriesToday !== undefined ? chicagoDay(when) : base.date),
  };
}

export function parseHealthPayload(
  value: unknown,
  when: Date,
): NowPatch | { error: string } {
  if (!value || typeof value !== "object") {
    return { error: "JSON object required" };
  }
  const root = value as Record<string, unknown>;
  const data =
    root.data && typeof root.data === "object"
      ? (root.data as Record<string, unknown>)
      : root;
  const metrics = Array.isArray(data.metrics) ? data.metrics : null;
  const workouts = Array.isArray(data.workouts) ? data.workouts : null;
  if (!metrics && !workouts) {
    return { error: "metrics or workouts required" };
  }

  const today = chicagoDay(when);
  const patch: NowPatch = {};

  if (metrics) {
    const calories = caloriesForDay(metrics, today);
    if (calories !== null) {
      patch.caloriesToday = calories;
      patch.date = today;
    }
    const sleep = sleepFromMetrics(metrics, when);
    if (sleep) {
      patch.sleepHours = sleep.hours;
    }
    const score = sleepScoreFromMetrics(metrics);
    if (score !== undefined) patch.sleepScore = score;
  }

  if (workouts) {
    const activity = latestWorkout(workouts);
    if (activity) patch.lastActivity = activity;
  }

  return patch;
}

export function healthIsFresh(record: NowRecord, when: Date): boolean {
  const updated = Date.parse(record.updatedAt);
  if (Number.isNaN(updated)) return false;
  return when.getTime() - updated <= STALE_MS;
}

export function caloriesLine(
  record: NowRecord | null,
  when: Date,
): string | null {
  if (!record || !healthIsFresh(record, when)) return null;
  if (record.date !== chicagoDay(when)) return null;
  if (record.caloriesToday == null) return null;
  const calories = Math.round(record.caloriesToday).toLocaleString("en-US");
  if (record.lastActivity?.name) {
    return `${calories} calories burned today / last activity was ${record.lastActivity.name}`;
  }
  return `${calories} calories burned today`;
}

export function sleepLine(record: NowRecord | null, when: Date): string | null {
  if (!record || !healthIsFresh(record, when)) return null;
  if (record.sleepHours == null) return null;
  const hours = formatHours(record.sleepHours);
  if (record.sleepScore == null) {
    return `${hours} hours of sleep last night`;
  }
  return `${hours} hours of sleep last night / ${Math.round(record.sleepScore)} sleep score`;
}

export function relativeAge(fromIso: string, when: Date): string | null {
  const then = Date.parse(fromIso);
  if (Number.isNaN(then)) return null;
  const minutes = Math.max(0, Math.floor((when.getTime() - then) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) {
    return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function commitAriaLabel(commit: LastCommit): string {
  if (commit.additions == null || commit.deletions == null) {
    return `Commit ${commit.shortSha}`;
  }
  return `Commit ${commit.shortSha}, ${commit.additions} additions, ${commit.deletions} deletions`;
}

export function commitAge(
  commit: LastCommit | null,
  when: Date,
): string | null {
  if (!commit?.committedAt) return null;
  return relativeAge(commit.committedAt, when);
}

export function commitStats(
  commit: LastCommit,
): { additions: number; deletions: number } | null {
  if (commit.additions == null || commit.deletions == null) return null;
  return { additions: commit.additions, deletions: commit.deletions };
}

function parseLastActivity(value: unknown): LastActivity | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.name !== "string" || typeof row.endedAt !== "string") {
    return null;
  }
  const name = row.name.trim();
  if (!name) return null;
  return { name, endedAt: row.endedAt };
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function caloriesForDay(metrics: unknown[], day: string): number | null {
  const metric = metrics.find(
    (item) =>
      item &&
      typeof item === "object" &&
      (item as { name?: unknown }).name === "active_energy",
  ) as { units?: unknown; data?: unknown } | undefined;
  if (!metric || !Array.isArray(metric.data)) return null;
  let total = 0;
  let found = false;
  for (const point of metric.data) {
    if (!point || typeof point !== "object") continue;
    const row = point as Record<string, unknown>;
    const qty = typeof row.qty === "number" ? row.qty : null;
    const at = parseHaeDate(row.date);
    if (qty == null || !at) continue;
    if (chicagoDay(at) !== day) continue;
    total += toKcal(qty, metric.units);
    found = true;
  }
  return found ? total : null;
}

function toKcal(qty: number, units: unknown): number {
  if (typeof units === "string" && units.toLowerCase() === "kj") {
    return qty / 4.184;
  }
  return qty;
}

function sleepFromMetrics(
  metrics: unknown[],
  when: Date,
): { hours: number } | null {
  const metric = metrics.find(
    (item) =>
      item &&
      typeof item === "object" &&
      (item as { name?: unknown }).name === "sleep_analysis",
  ) as { data?: unknown } | undefined;
  if (!metric || !Array.isArray(metric.data) || metric.data.length === 0) {
    return null;
  }

  const summarized = metric.data.filter(
    (point) =>
      point &&
      typeof point === "object" &&
      ("totalSleep" in (point as object) || "asleep" in (point as object)),
  ) as Record<string, unknown>[];

  if (summarized.length) {
    const latest = summarized
      .map((row) => ({ row, at: sleepInstant(row) }))
      .filter((item) => item.at)
      .sort((a, b) => b.at!.valueOf() - a.at!.valueOf())[0];
    if (!latest) return null;
    const hours = sleepHoursFromSummary(latest.row);
    if (hours == null) return null;
    return { hours };
  }

  const hours = sleepHoursFromSegments(metric.data, when);
  return hours == null ? null : { hours };
}

function sleepHoursFromSummary(row: Record<string, unknown>): number | null {
  if (typeof row.totalSleep === "number" && Number.isFinite(row.totalSleep)) {
    return row.totalSleep;
  }
  const parts = ["asleep", "core", "deep", "rem"]
    .map((key) => row[key])
    .filter((value): value is number => typeof value === "number");
  if (!parts.length) return null;
  return parts.reduce((sum, value) => sum + value, 0);
}

function sleepHoursFromSegments(points: unknown[], when: Date): number | null {
  let total = 0;
  let found = false;
  let latestEnd = 0;
  const asleep = new Set(["Asleep", "Core", "REM", "Deep", "Unspecified"]);
  for (const point of points) {
    if (!point || typeof point !== "object") continue;
    const row = point as Record<string, unknown>;
    if (typeof row.value !== "string" || !asleep.has(row.value)) continue;
    const qty = typeof row.qty === "number" ? row.qty : null;
    const end = parseHaeDate(row.endDate ?? row.end);
    if (qty == null) continue;
    total += qty;
    found = true;
    if (end) latestEnd = Math.max(latestEnd, end.valueOf());
  }
  if (!found) return null;
  if (latestEnd && when.getTime() - latestEnd > STALE_MS) return null;
  return total;
}

function sleepScoreFromMetrics(metrics: unknown[]): number | undefined {
  const metric = metrics.find((item) => {
    if (!item || typeof item !== "object") return false;
    const name = (item as { name?: unknown }).name;
    return name === "sleep_score" || name === "sleepScore";
  }) as { data?: unknown } | undefined;
  if (!metric || !Array.isArray(metric.data) || !metric.data.length) {
    return undefined;
  }
  const latest = [...metric.data]
    .reverse()
    .find(
      (point) =>
        point &&
        typeof point === "object" &&
        typeof (point as { qty?: unknown }).qty === "number",
    ) as { qty: number } | undefined;
  return latest ? latest.qty : undefined;
}

function sleepInstant(row: Record<string, unknown>): Date | null {
  return (
    parseHaeDate(row.sleepEnd) ??
    parseHaeDate(row.inBedEnd) ??
    parseHaeDate(row.date)
  );
}

function latestWorkout(workouts: unknown[]): LastActivity | null {
  let best: { name: string; endedAt: Date } | null = null;
  for (const workout of workouts) {
    if (!workout || typeof workout !== "object") continue;
    const row = workout as Record<string, unknown>;
    if (typeof row.name !== "string" || !row.name.trim()) continue;
    const ended = parseHaeDate(row.end) ?? parseHaeDate(row.start);
    if (!ended) continue;
    if (!best || ended.valueOf() > best.endedAt.valueOf()) {
      best = { name: row.name.trim().toLowerCase(), endedAt: ended };
    }
  }
  return best
    ? { name: best.name, endedAt: best.endedAt.toISOString() }
    : null;
}

function formatHours(hours: number): string {
  return (Math.round(hours * 10) / 10).toFixed(1);
}

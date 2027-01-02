const CHICAGO = "America/Chicago";

export const VISITS_KEY = "visits";
export const SITE_TAG = "c9d0dbe45bf242b88fe30e76bdd88fa8";
export const GRAPHQL_URL = "https://api.cloudflare.com/client/v4/graphql";
export const SETTLE_DAYS = 3;

const MONTH_KEY = /^\d{4}-\d{2}$/;

export type VisitsRecord = {
  months: Record<string, number>;
  updatedAt: string;
};

export type MonthWindow = {
  month: string;
  start: string;
  end: string;
};

export function chicagoMonth(when: Date): string {
  const parts = chicagoParts(when);
  return `${parts.year}-${parts.month}`;
}

export function previousMonth(month: string): string {
  const [year, monthNumber] = splitMonth(month);
  if (monthNumber === 1) return `${year - 1}-12`;
  return `${year}-${String(monthNumber - 1).padStart(2, "0")}`;
}

export function monthsToRefresh(when: Date): string[] {
  const current = chicagoMonth(when);
  const day = Number(chicagoParts(when).day);
  if (day <= SETTLE_DAYS) return [previousMonth(current), current];
  return [current];
}

export function monthWindow(month: string): MonthWindow {
  const [year, monthNumber] = splitMonth(month);
  const start = chicagoMidnightUtc(year, monthNumber, 1);
  const next =
    monthNumber === 12
      ? { year: year + 1, month: 1 }
      : { year, month: monthNumber + 1 };
  const end = chicagoMidnightUtc(next.year, next.month, 1);
  return {
    month,
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

export function parseVisitsRecord(value: unknown): VisitsRecord | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.updatedAt !== "string") return null;
  if (!row.months || typeof row.months !== "object" || Array.isArray(row.months)) {
    return null;
  }
  const months: Record<string, number> = {};
  for (const [key, visits] of Object.entries(row.months as Record<string, unknown>)) {
    if (!MONTH_KEY.test(key)) return null;
    if (typeof visits !== "number" || !Number.isFinite(visits) || visits < 0) {
      return null;
    }
    months[key] = visits;
  }
  return { months, updatedAt: row.updatedAt };
}

export function mergeMonthVisits(
  current: VisitsRecord | null,
  month: string,
  visits: number,
  when: Date,
): VisitsRecord {
  if (!MONTH_KEY.test(month)) {
    throw new Error(`invalid month ${month}`);
  }
  if (!Number.isFinite(visits) || visits < 0) {
    throw new Error(`invalid visits ${visits}`);
  }
  return {
    months: { ...(current?.months ?? {}), [month]: visits },
    updatedAt: when.toISOString(),
  };
}

export function yearVisits(record: VisitsRecord, year: string): number {
  let total = 0;
  for (const [month, visits] of Object.entries(record.months)) {
    if (month.startsWith(`${year}-`)) total += visits;
  }
  return total;
}

export function visitsLine(
  record: VisitsRecord | null,
  when: Date,
): string | null {
  if (!record) return null;
  const month = chicagoMonth(when);
  const monthVisits = record.months[month];
  if (monthVisits == null || monthVisits <= 0) return null;
  const year = month.slice(0, 4);
  const monthText = Math.round(monthVisits).toLocaleString("en-US");
  const yearText = Math.round(yearVisits(record, year)).toLocaleString("en-US");
  return `${monthText} visitors this month / ${yearText} this year`;
}

export function visitsQuery(): string {
  return `query Visits($accountTag: string!, $siteTag: string!, $start: Time!, $end: Time!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      rumPageloadEventsAdaptiveGroups(
        filter: { siteTag: $siteTag, datetime_geq: $start, datetime_lt: $end }
        limit: 10
      ) {
        count
        sum { visits }
        avg { sampleInterval }
      }
    }
  }
}`;
}

export type GraphQLErrorInfo = {
  message: string;
  path: unknown;
  code: string | null;
};

export type VisitsQueryResult =
  | { kind: "ok"; visits: number; accountsEmpty: false }
  | {
      kind: "auth" | "graphql";
      errors: GraphQLErrorInfo[];
      accountsEmpty: boolean;
    }
  | { kind: "account"; accountsEmpty: true; errors: GraphQLErrorInfo[] };

const AUTH_CODE = /auth|permission|unauthori[sz]ed|forbidden|10000|9109/i;
const AUTH_MESSAGE =
  /auth|permission|unauthori[sz]ed|forbidden|not authorized|access denied/i;

export function readVisitsResponse(value: unknown): VisitsQueryResult {
  if (!value || typeof value !== "object") {
    throw new Error("GraphQL response is not an object");
  }
  const body = value as {
    errors?: unknown;
    data?: {
      viewer?: {
        accounts?: Array<{
          rumPageloadEventsAdaptiveGroups?: Array<{
            sum?: { visits?: unknown };
          }>;
        }> | null;
      } | null;
    } | null;
  };
  const errors = readGraphQLErrors(body.errors);
  const accounts = body.data?.viewer?.accounts;
  const accountsEmpty = !Array.isArray(accounts) || accounts.length === 0;

  if (errors.length > 0) {
    return {
      kind: errors.some(isAuthError) ? "auth" : "graphql",
      errors,
      accountsEmpty,
    };
  }
  if (accountsEmpty) {
    return { kind: "account", accountsEmpty: true, errors };
  }

  const groups = accounts[0]?.rumPageloadEventsAdaptiveGroups;
  if (!Array.isArray(groups)) {
    throw new Error("GraphQL response missing rumPageloadEventsAdaptiveGroups");
  }
  if (groups.length === 0) {
    return { kind: "ok", visits: 0, accountsEmpty: false };
  }
  let visits = 0;
  for (const group of groups) {
    const value = group?.sum?.visits;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new Error("GraphQL group missing visits");
    }
    visits += value;
  }
  return { kind: "ok", visits, accountsEmpty: false };
}

export function parseVisitsResponse(value: unknown): number {
  const result = readVisitsResponse(value);
  if (result.kind !== "ok") {
    const message =
      result.errors.map((error) => error.message).join("; ") ||
      "GraphQL returned no account";
    throw new Error(message);
  }
  return result.visits;
}

function readGraphQLErrors(value: unknown): GraphQLErrorInfo[] {
  if (!Array.isArray(value)) return [];
  return value.map((error) => {
    if (!error || typeof error !== "object") {
      return { message: "GraphQL error", path: null, code: null };
    }
    const row = error as {
      message?: unknown;
      path?: unknown;
      extensions?: { code?: unknown };
    };
    const code = row.extensions?.code;
    return {
      message: typeof row.message === "string" ? row.message : "GraphQL error",
      path: row.path ?? null,
      code: code == null ? null : String(code),
    };
  });
}

function isAuthError(error: GraphQLErrorInfo): boolean {
  return (
    (error.code != null && AUTH_CODE.test(error.code)) ||
    AUTH_MESSAGE.test(error.message)
  );
}

function splitMonth(month: string): [number, number] {
  if (!MONTH_KEY.test(month)) {
    throw new Error(`invalid month ${month}`);
  }
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  if (monthNumber < 1 || monthNumber > 12) {
    throw new Error(`invalid month ${month}`);
  }
  return [year, monthNumber];
}

function chicagoParts(when: Date): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CHICAGO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(when);
  const bag: Record<string, string> = {};
  for (const part of parts) bag[part.type] = part.value;
  return {
    year: bag.year,
    month: bag.month,
    day: bag.day,
    hour: bag.hour,
    minute: bag.minute,
    second: bag.second,
  };
}

function chicagoMidnightUtc(year: number, month: number, day: number): Date {
  let utc = Date.UTC(year, month - 1, day, 6, 0, 0);
  for (let i = 0; i < 4; i++) {
    const parts = chicagoParts(new Date(utc));
    const asUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    );
    const wanted = Date.UTC(year, month - 1, day, 0, 0, 0);
    utc += wanted - asUtc;
  }
  return new Date(utc);
}

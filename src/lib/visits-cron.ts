import {
  GRAPHQL_URL,
  SITE_TAG,
  VISITS_KEY,
  mergeMonthVisits,
  monthWindow,
  monthsToRefresh,
  parseVisitsRecord,
  readVisitsResponse,
  visitsQuery,
  type GraphQLErrorInfo,
} from "./visits";

export const GRAPHQL_TIMEOUT_MS = 20_000;

export type VisitsEnv = {
  NOW: KVNamespace;
  CF_ACCOUNT_ID?: string;
  CF_ANALYTICS_API_TOKEN?: string;
  CF_ANALYTICS_GRAPHQL_URL?: string;
};

export async function refreshVisits(
  env: VisitsEnv,
  when: Date,
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis),
): Promise<void> {
  const token = env.CF_ANALYTICS_API_TOKEN?.trim();
  if (!token) {
    console.log(
      JSON.stringify({
        event: "visits_cron_skip",
        reason: "missing CF_ANALYTICS_API_TOKEN",
      }),
    );
    return;
  }
  const accountId = env.CF_ACCOUNT_ID?.trim();
  if (!accountId) {
    console.log(
      JSON.stringify({
        event: "visits_cron_skip",
        reason: "missing CF_ACCOUNT_ID",
      }),
    );
    return;
  }

  const current = parseVisitsRecord(await env.NOW.get(VISITS_KEY, "json"));
  const endpoint = env.CF_ANALYTICS_GRAPHQL_URL?.trim() || GRAPHQL_URL;
  let next = current;

  try {
    for (const month of monthsToRefresh(when)) {
      const visits = await queryMonthVisits({
        endpoint,
        token,
        accountId,
        month,
        fetchImpl,
      });
      if (visits === 0) {
        console.log(
          JSON.stringify({
            event: "visits_cron_zero",
            month,
            visits: 0,
          }),
        );
      }
      next = mergeMonthVisits(next, month, visits, when);
    }
  } catch (error) {
    if (error instanceof VisitsCronError) {
      console.log(JSON.stringify(error.log));
      return;
    }
    console.log(
      JSON.stringify({
        event: "visits_cron_transport_error",
        reason: error instanceof Error ? error.message : "unknown error",
      }),
    );
    return;
  }

  if (!next) return;
  await env.NOW.put(VISITS_KEY, JSON.stringify(next));
  console.log(
    JSON.stringify({
      event: "visits_cron_ok",
      months: monthsToRefresh(when),
      updatedAt: next.updatedAt,
    }),
  );
}

async function queryMonthVisits(input: {
  endpoint: string;
  token: string;
  accountId: string;
  month: string;
  fetchImpl: typeof fetch;
}): Promise<number> {
  const window = monthWindow(input.month);
  let response: Response;
  try {
    response = await input.fetchImpl(input.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: visitsQuery(),
        variables: {
          accountTag: input.accountId,
          siteTag: SITE_TAG,
          start: window.start,
          end: window.end,
        },
      }),
      signal: AbortSignal.timeout(GRAPHQL_TIMEOUT_MS),
    });
  } catch (error) {
    throw new VisitsCronError({
      event: "visits_cron_transport_error",
      month: input.month,
      reason: error instanceof Error ? error.message : "GraphQL request failed",
    });
  }
  if (response.status === 401 || response.status === 403) {
    throw new VisitsCronError({
      event: "visits_cron_auth_error",
      month: input.month,
      accountsEmpty: true,
      errors: [
        {
          message: `GraphQL HTTP ${response.status}`,
          path: null,
          code: String(response.status),
        },
      ],
    });
  }
  if (!response.ok) {
    throw new VisitsCronError({
      event: "visits_cron_transport_error",
      month: input.month,
      reason: `GraphQL HTTP ${response.status}`,
    });
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    throw new VisitsCronError({
      event: "visits_cron_transport_error",
      month: input.month,
      reason: error instanceof Error ? error.message : "GraphQL body was not JSON",
    });
  }

  let result;
  try {
    result = readVisitsResponse(payload);
  } catch (error) {
    throw new VisitsCronError({
      event: "visits_cron_transport_error",
      month: input.month,
      reason: error instanceof Error ? error.message : "GraphQL response unreadable",
    });
  }
  if (result.kind === "auth") {
    throw new VisitsCronError({
      event: "visits_cron_auth_error",
      month: input.month,
      accountsEmpty: result.accountsEmpty,
      errors: result.errors,
    });
  }
  if (result.kind === "graphql") {
    throw new VisitsCronError({
      event: "visits_cron_graphql_error",
      month: input.month,
      accountsEmpty: result.accountsEmpty,
      errors: result.errors,
    });
  }
  if (result.kind === "account") {
    throw new VisitsCronError({
      event: "visits_cron_account_empty",
      month: input.month,
      accountsEmpty: true,
      errors: result.errors,
    });
  }
  if (result.kind !== "ok") {
    throw new VisitsCronError({
      event: "visits_cron_transport_error",
      month: input.month,
      reason: "GraphQL response unreadable",
    });
  }
  return result.visits;
}

class VisitsCronError extends Error {
  log: Record<string, unknown>;
  constructor(log: {
    event: string;
    month: string;
    accountsEmpty?: boolean;
    errors?: GraphQLErrorInfo[];
    reason?: string;
  }) {
    super(log.reason ?? log.event);
    this.log = log;
  }
}

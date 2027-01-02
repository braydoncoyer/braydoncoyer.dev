import {
  GRAPHQL_URL,
  SITE_TAG,
  VISITS_KEY,
  mergeMonthVisits,
  monthWindow,
  monthsToRefresh,
  parseVisitsRecord,
  parseVisitsResponse,
  visitsQuery,
} from "./visits";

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
      next = mergeMonthVisits(next, month, visits, when);
    }
  } catch (error) {
    console.log(
      JSON.stringify({
        event: "visits_cron_error",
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
  const response = await input.fetchImpl(input.endpoint, {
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
  });
  if (!response.ok) {
    throw new Error(`GraphQL HTTP ${response.status}`);
  }
  return parseVisitsResponse(await response.json());
}

/// <reference types="astro/client" />
/// <reference path="../worker-configuration.d.ts" />

interface Env {
  HEALTH_INGEST_TOKEN?: string;
  CF_ANALYTICS_API_TOKEN?: string;
  CF_ANALYTICS_GRAPHQL_URL?: string;
}

declare namespace Cloudflare {
  interface Env {
    HEALTH_INGEST_TOKEN?: string;
    CF_ANALYTICS_API_TOKEN?: string;
    CF_ANALYTICS_GRAPHQL_URL?: string;
  }
}

/// <reference types="astro/client" />
/// <reference path="../worker-configuration.d.ts" />

interface Env {
  HEALTH_INGEST_TOKEN?: string;
}

declare namespace Cloudflare {
  interface Env {
    HEALTH_INGEST_TOKEN?: string;
  }
}


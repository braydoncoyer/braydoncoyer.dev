import { handle } from "@astrojs/cloudflare/handler";
import { refreshVisits } from "./lib/visits-cron";

export default {
  fetch: handle,
  async scheduled(controller, env, _ctx) {
    await refreshVisits(env, new Date(controller.scheduledTime));
  },
} satisfies ExportedHandler<Env>;

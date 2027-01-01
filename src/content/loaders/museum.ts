import type { Loader } from "astro/loaders";
import { loadMuseumArtifacts } from "../../lib/museum";

export function museumLoader(): Loader {
  return {
    name: "museum-loader",
    load: async ({ store, parseData, logger }) => {
      store.clear();
      const artifacts = await loadMuseumArtifacts(logger);
      for (const artifact of artifacts) {
        const data = await parseData({ id: artifact.slug, data: artifact });
        store.set({ id: artifact.slug, data });
      }
    },
  };
}

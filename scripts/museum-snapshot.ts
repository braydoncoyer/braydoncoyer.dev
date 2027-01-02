import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  fetchPublishedArtifacts,
  selectMuseumArtifacts,
} from "../src/lib/museum.ts";

const artifacts = selectMuseumArtifacts(await fetchPublishedArtifacts());
const path = resolve("src/data/museum-snapshot.json");
writeFileSync(path, `${JSON.stringify(artifacts, null, 2)}\n`);
console.log(`wrote ${artifacts.length} artifacts to ${path}`);
for (const artifact of artifacts) {
  console.log(`${artifact.rank} ${artifact.slug}`);
}

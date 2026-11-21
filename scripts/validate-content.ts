import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateContent } from "../src/data/validate.ts";
import type { CollectionName } from "../src/data/validate.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
function readCollection(name: CollectionName): unknown[] {
  const directory = resolve(root, "content", name);
  return readdirSync(directory)
    .filter((entry) => entry.endsWith(".json"))
    .map((entry) => {
      try {
        return JSON.parse(
          readFileSync(resolve(directory, entry), "utf8"),
        ) as unknown;
      } catch (error) {
        throw new Error(`无法读取 content/${name}/${entry}`, { cause: error });
      }
    });
}

const { places, events, media, sources } = validateContent({
  places: readCollection("places"),
  events: readCollection("events"),
  media: readCollection("media"),
  sources: readCollection("sources"),
});

for (const entry of media) {
  if (entry.localPath)
    readFileSync(resolve(root, "public", entry.localPath.slice(1)));
}
console.log(
  `Content validated: ${places.length} places, ${events.length} events, ${media.length} media, ${sources.length} sources.`,
);

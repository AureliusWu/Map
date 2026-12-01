import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { collections, validateCityPackage } from "../src/data/validate.ts";
import type { RawContent } from "../src/data/validate.ts";

export function readContentFromDisk(root: string): RawContent {
  return readCollections(join(root, "content"));
}

export function cityDirectories(root: string) {
  const selected = process.env.CHRONOMAP_CITY_DIR;
  const directory = selected ? resolve(root, selected) : join(root, "content");
  const publicDir = selected ? join(directory, "public") : join(root, "public");
  return { directory, publicDir };
}

export function readCityPackage(root: string) {
  const { directory } = cityDirectories(root);
  return validateCityPackage({
    format: "chronomap-city",
    schemaVersion: 1,
    city: JSON.parse(
      readFileSync(join(directory, "city.json"), "utf8"),
    ) as unknown,
    content: readCollections(directory),
  });
}

function readCollections(baseDirectory: string): RawContent {
  const content: RawContent = {
    places: [],
    events: [],
    media: [],
    sources: [],
    stories: [],
  };
  for (const kind of collections) {
    const directory = join(baseDirectory, kind);
    for (const entry of readdirSync(directory)
      .filter((name) => name.endsWith(".json"))
      .sort()) {
      try {
        content[kind].push(
          JSON.parse(readFileSync(join(directory, entry), "utf8")) as unknown,
        );
      } catch (error) {
        throw new Error(`无法读取 content/${kind}/${entry}`, { cause: error });
      }
    }
  }
  return content;
}

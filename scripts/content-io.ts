import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { collections } from "../src/data/validate.ts";
import type { RawContent } from "../src/data/validate.ts";

export function readContentFromDisk(root: string): RawContent {
  const content: RawContent = {
    places: [],
    events: [],
    media: [],
    sources: [],
    stories: [],
  };
  for (const kind of collections) {
    const directory = join(root, "content", kind);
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

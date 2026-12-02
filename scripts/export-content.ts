import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  collections,
  validateCityPackage,
  validateContent,
} from "../src/data/validate.ts";

const [input, output] = process.argv.slice(2);
if (!input || !output || process.argv.length !== 4) {
  throw new Error(
    "用法 npm run content:unpack -- chronomap-content.json 新目录",
  );
}
const raw: unknown = JSON.parse(readFileSync(input, "utf8"));
const archive =
  raw && typeof raw === "object" && "format" in raw
    ? validateCityPackage(raw)
    : undefined;
const content = archive?.content ?? validateContent(raw);
mkdirSync(output);
if (archive) {
  writeFileSync(
    join(output, "city.json"),
    JSON.stringify(archive.city, null, 2) + "\n",
    { flag: "wx" },
  );
}
for (const kind of collections) {
  const directory = join(output, kind);
  mkdirSync(directory);
  for (const item of content[kind]) {
    writeFileSync(
      join(directory, `${item.id}.json`),
      JSON.stringify(item, null, 2) + "\n",
      { flag: "wx" },
    );
  }
}
console.log(`内容已导出到 ${output}`);

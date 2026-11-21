import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateContent } from "../src/data/validate.ts";
import { readContentFromDisk } from "./content-io.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const { places, events, media, sources, stories } = validateContent(
  readContentFromDisk(root),
);

for (const entry of media) {
  if (entry.localPath)
    readFileSync(resolve(root, "public", entry.localPath.slice(1)));
}
if (process.argv.includes("--candidate")) {
  const verifiedCount = places.filter(
    (place) =>
      place.verificationStatus === "verified" &&
      events.some(
        (event) =>
          event.placeId === place.id && event.verificationStatus === "verified",
      ),
  ).length;
  const licensedCount = media.filter(
    (entry) => entry.reuseAllowed && entry.localPath && entry.licenseUrl,
  ).length;
  if (verifiedCount < 15 || licensedCount < 5) {
    throw new Error(
      `发布候选至少需要 15 个已核验地点和 5 张可重用影像，目前为 ${verifiedCount} 个地点、${licensedCount} 张影像。`,
    );
  }
  console.log(
    `Release candidate: ${verifiedCount} verified places, ${licensedCount} licensed local images.`,
  );
}
console.log(
  `Content validated: ${places.length} places, ${events.length} events, ${media.length} media, ${sources.length} sources, ${stories.length} stories.`,
);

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
  const packageInfo = JSON.parse(
    readFileSync(resolve(root, "package.json"), "utf8"),
  ) as { version: string };
  const major = Number(packageInfo.version.split(".")[0]);
  const minimumPlaces = major >= 1 ? 100 : 15;
  const verifiedEvents = new Set(
    events
      .filter(({ verificationStatus }) => verificationStatus === "verified")
      .map(({ placeId }) => placeId),
  );
  const verifiedCount = places.filter(
    (place) =>
      place.verificationStatus === "verified" && verifiedEvents.has(place.id),
  ).length;
  const localMedia = media.filter(({ localPath }) => localPath);
  if (
    localMedia.some(
      ({ reuseAllowed, licenseUrl }) => !reuseAllowed || !licenseUrl,
    )
  ) {
    throw new Error("发布须附所有本地影像的可复用许可链接。");
  }
  const licensedCount = localMedia.length;
  if (verifiedCount < minimumPlaces || licensedCount < 5) {
    throw new Error(
      `发布至少需要 ${minimumPlaces} 个已核验地点和 5 张可重用影像，目前为 ${verifiedCount} 个地点、${licensedCount} 张影像。`,
    );
  }
  console.log(
    `Release candidate: ${verifiedCount} verified places, ${licensedCount} licensed local images.`,
  );
}
console.log(
  `Content validated: ${places.length} places, ${events.length} events, ${media.length} media, ${sources.length} sources, ${stories.length} stories.`,
);

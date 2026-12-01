import { z } from "zod";
import {
  citySchema,
  districtSchema,
  eventSchema,
  mediaSchema,
  placeSchema,
  sourceSchema,
  storySchema,
} from "../domain/schema.ts";

export const collections = [
  "places",
  "events",
  "media",
  "sources",
  "stories",
] as const;
export type CollectionName = (typeof collections)[number];
export type RawContent = Record<CollectionName, unknown[]>;

const contentSchema = z.strictObject({
  places: z.array(placeSchema),
  events: z.array(eventSchema),
  media: z.array(mediaSchema),
  sources: z.array(sourceSchema),
  stories: z.array(storySchema),
});

export type Content = z.infer<typeof contentSchema>;

const cityPackageSchema = z.strictObject({
  format: z.literal("chronomap-city"),
  schemaVersion: z.literal(1),
  city: citySchema,
  content: z.unknown(),
});

export function validateCityPackage(raw: unknown) {
  const archive = cityPackageSchema.parse(raw);
  return {
    ...archive,
    content: validateContent(archive.content, archive.city.districts),
  };
}

export function validateContent(
  raw: unknown,
  cityDistricts: readonly string[] = districtSchema.options,
): Content {
  const content = contentSchema.parse(raw);
  const problems: string[] = [];
  const allIds = new Set<string>();
  const slugs = new Set<string>();

  function register(set: Set<string>, value: string, label: string) {
    if (set.has(value)) problems.push(`重复 ${label}: ${value}`);
    set.add(value);
  }

  function checkRefs(
    owner: string,
    refs: string[],
    validIds: ReadonlySet<string>,
  ) {
    const seen = new Set<string>();
    for (const ref of refs) {
      register(seen, ref, `${owner} 引用`);
      if (!validIds.has(ref))
        problems.push(`${owner} 引用了不存在或不归属该条目的 ID: ${ref}`);
    }
  }

  for (const name of collections) {
    for (const entry of content[name]) register(allIds, entry.id, "ID");
  }

  const sources = new Set(content.sources.map(({ id }) => id));
  const eventsById = new Map(content.events.map((event) => [event.id, event]));
  const mediaById = new Map(content.media.map((image) => [image.id, image]));
  const places = new Map(content.places.map((place) => [place.id, place]));
  const allowedDistricts = new Set(cityDistricts);
  for (const place of content.places) {
    register(slugs, place.slug, "slug");
    const districts = new Set<string>();
    for (const district of place.districts ?? []) {
      register(districts, district, `${place.id} 行政区`);
      if (!allowedDistricts.has(district)) {
        problems.push(`${place.id} 使用了城市档案未列出的行政区: ${district}`);
      }
    }
    checkRefs(place.id, place.sourceIds, sources);
    if (place.location)
      checkRefs(`${place.id} 位置`, place.location.sourceIds, sources);
    if (place.amapReference)
      checkRefs(`${place.id} 高德点位`, place.amapReference.sourceIds, sources);
    for (const name of place.historicalNames)
      checkRefs(`${place.id} 旧名`, name.sourceIds, sources);
    checkRefs(
      place.id,
      place.eventIds,
      new Set(
        content.events
          .filter(({ placeId }) => placeId === place.id)
          .map(({ id }) => id),
      ),
    );
    checkRefs(
      place.id,
      place.mediaIds,
      new Set(
        content.media
          .filter(({ placeId }) => placeId === place.id)
          .map(({ id }) => id),
      ),
    );
  }

  for (const place of content.places) {
    const comparisonKeys = new Set<string>();
    for (const pair of place.comparisons ?? []) {
      const prefix = `${place.id} 影像对照`;
      register(
        comparisonKeys,
        `${pair.olderMediaId}/${pair.newerMediaId}`,
        prefix,
      );
      checkRefs(
        prefix,
        [pair.olderMediaId, pair.newerMediaId],
        new Set(place.mediaIds),
      );
      const older = mediaById.get(pair.olderMediaId);
      const newer = mediaById.get(pair.newerMediaId);
      if (
        !older?.reuseAllowed ||
        !newer?.reuseAllowed ||
        !older.localPath ||
        !newer.localPath ||
        !older.licenseUrl ||
        !newer.licenseUrl
      ) {
        problems.push(`${prefix}须引用两张有许可、含本地文件的影像`);
        continue;
      }
      const start = older.time;
      const end = newer.time;
      if (
        start.precision !== "exact" ||
        end.precision !== "exact" ||
        (start.endYear ?? start.startYear) >= end.startYear
      ) {
        problems.push(`${prefix}须有明确且不同的年代`);
      }
      if (
        pair.mode === "aligned" &&
        (older.viewMatch !== "matched" ||
          newer.viewMatch !== "matched" ||
          !older.width ||
          !older.height ||
          !newer.width ||
          !newer.height ||
          older.width * newer.height !== newer.width * older.height)
      ) {
        problems.push(`${prefix}启用滑动对比前须核查匹配机位与画幅`);
      }
    }
  }

  const eventIds = new Set(eventsById.keys());
  for (const event of content.events) {
    checkRefs(event.id, event.sourceIds, sources);
    const relations = event.relatedEvents ?? [];
    checkRefs(
      `${event.id} 关联事件`,
      relations.map(({ eventId }) => eventId),
      eventIds,
    );
    for (const relation of relations) {
      checkRefs(`${event.id} 关联证据`, relation.sourceIds, sources);
      if (relation.eventId === event.id)
        problems.push(`${event.id} 不能关联自身`);
      if (
        event.verificationStatus !== "verified" ||
        eventsById.get(relation.eventId)?.verificationStatus !== "verified"
      ) {
        problems.push(`${event.id} 关联事件须先核验两条事件`);
      }
    }
    if (!places.get(event.placeId)?.eventIds.includes(event.id)) {
      problems.push(`${event.id} 缺少对应地点的事件引用: ${event.placeId}`);
    }
  }
  for (const media of content.media) {
    checkRefs(media.id, media.sourceIds, sources);
    if (!places.get(media.placeId)?.mediaIds.includes(media.id)) {
      problems.push(`${media.id} 缺少对应地点的媒体引用: ${media.placeId}`);
    }
  }

  const storySlugs = new Set<string>();
  for (const story of content.stories) {
    register(storySlugs, story.slug, "专题 slug");
    checkRefs(
      story.id,
      story.steps.map(({ placeId }) => placeId),
      new Set(places.keys()),
    );
    for (const step of story.steps) {
      const place = places.get(step.placeId);
      if (place)
        checkRefs(
          `${story.id} / ${place.name}`,
          step.eventIds,
          new Set(place.eventIds),
        );
    }
  }

  if (problems.length) throw new Error(problems.join("\n"));
  return content;
}

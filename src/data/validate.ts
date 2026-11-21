import { z } from "zod";
import {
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

export function validateContent(raw: RawContent): Content {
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
  const places = new Map(content.places.map((place) => [place.id, place]));
  for (const place of content.places) {
    register(slugs, place.slug, "slug");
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

  for (const event of content.events) {
    checkRefs(event.id, event.sourceIds, sources);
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

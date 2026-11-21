import type { Place } from "../domain/schema";
import { compareTime } from "../domain/time";
import type { Content } from "./validate";

function normalize(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("zh-CN").replace(/\s+/g, "");
}

function indexById<T extends { id: string }>(entries: T[]) {
  return new Map(entries.map((entry) => [entry.id, entry]));
}

function resolveIds<T>(
  index: ReadonlyMap<string, T>,
  ids: readonly string[],
): T[] {
  return ids.map((id) => {
    const entry = index.get(id);
    if (!entry) throw new Error(`档案索引缺少 ${id}`);
    return entry;
  });
}

export function createRepository(content: Content) {
  const places = [...content.places].sort((a, b) =>
    a.slug.localeCompare(b.slug),
  );
  const slugs = new Map(places.map((place) => [place.slug, place]));
  const sources = indexById(content.sources);
  const events = indexById(content.events);
  const media = indexById(content.media);
  const searchIndex = places.map((place) => ({
    place,
    terms: [
      place.name,
      ...place.aliases,
      ...place.historicalNames.map(({ name }) => name),
    ].map(normalize),
  }));

  return {
    listPlaces: (): readonly Place[] => places,
    findPlaceBySlug: (slug: string) => slugs.get(slug),
    searchPlaces(query: string): readonly Place[] {
      const normalized = normalize(query);
      if (!normalized) return places;
      return searchIndex
        .filter(({ terms }) => terms.some((term) => term.includes(normalized)))
        .map(({ place }) => place);
    },
    listEvents: (place: Place) =>
      resolveIds(events, place.eventIds).sort((a, b) =>
        compareTime(a.time, b.time),
      ),
    listMedia: (place: Place) =>
      resolveIds(media, place.mediaIds).sort((a, b) =>
        compareTime(a.time, b.time),
      ),
    listSources: (ids: readonly string[]) => resolveIds(sources, ids),
  };
}

export type PlaceRepository = ReturnType<typeof createRepository>;

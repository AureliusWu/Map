import {
  districtSchema,
  type City,
  type Event,
  type Place,
} from "../domain/schema";
import { compareTime, evidenceDecade } from "../domain/time";
import type { Content } from "./validate";
import { createResearchData } from "./research";

function normalize(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("zh-CN").replace(/\s+/g, "");
}

function indexById<T extends { id: string }>(entries: T[]) {
  return new Map(entries.map((entry) => [entry.id, entry]));
}

function resolveId<T>(index: ReadonlyMap<string, T>, id: string): T {
  const entry = index.get(id);
  if (!entry) throw new Error(`档案索引缺少 ${id}`);
  return entry;
}

function resolveIds<T>(
  index: ReadonlyMap<string, T>,
  ids: readonly string[],
): T[] {
  return ids.map((id) => resolveId(index, id));
}

export type DecadeFilter = number | "undated";
type PlaceFilters = {
  category?: Place["category"];
  decade?: DecadeFilter;
  district?: string;
  districtGroup?: string;
  withImages?: boolean;
};

export function createRepository(
  content: Content,
  cityDistricts: readonly string[] = districtSchema.options,
  districtGroups: NonNullable<City["districtGroups"]> = [],
) {
  const places = [...content.places].sort((a, b) =>
    a.slug.localeCompare(b.slug),
  );
  const placesById = indexById(places);
  const slugs = new Map(places.map((place) => [place.slug, place]));
  const sources = indexById(content.sources);
  const events = indexById(content.events);
  const stories = new Map(content.stories.map((story) => [story.slug, story]));
  const media = indexById(content.media);
  const groupsByDistrict = new Map(
    districtGroups.flatMap((group) =>
      group.districts.map((district) => [district, group] as const),
    ),
  );
  function listPlaceGroups(place: Place) {
    return [
      ...new Set(
        (place.districts ?? []).map((district) =>
          groupsByDistrict.get(district),
        ),
      ),
    ].filter((group) => group !== undefined);
  }
  const searchIndex = places.map((place) => {
    const relatedEvents = resolveIds(events, place.eventIds);
    const placeMedia = resolveIds(media, place.mediaIds);
    return {
      decades: new Set(
        [
          ...(place.recordedPeriod ? [place.existence] : []),
          ...relatedEvents.map(({ time }) => time),
          ...placeMedia.map(({ time }) => time),
        ].flatMap(evidenceDecade),
      ),
      hasImages: placeMedia.some(
        (entry) => entry.reuseAllowed && entry.localPath,
      ),
      districtGroups: listPlaceGroups(place).map(({ id }) => id),
      place,
      terms: [
        place.name,
        ...place.aliases,
        ...place.historicalNames.map(({ name }) => name),
        ...relatedEvents
          .filter(({ verificationStatus }) => verificationStatus === "verified")
          .map(({ title }) => title),
      ].map(normalize),
    };
  });

  const decades = [
    ...new Set(searchIndex.flatMap((entry) => [...entry.decades])),
  ].sort((a, b) => a - b);
  const districts = new Set(places.flatMap((place) => place.districts ?? []));
  const hasUndatedPlaces = searchIndex.some(
    (entry) => entry.decades.size === 0,
  );

  return {
    readResearchData: (city: City) => createResearchData(city, content),
    listStories: () => [...stories.values()],
    findStoryBySlug: (slug: string) => stories.get(slug),
    readStoryStep: (step: Content["stories"][number]["steps"][number]) => ({
      place: resolveId(placesById, step.placeId),
      events: resolveIds(events, step.eventIds),
    }),
    listDistricts: () =>
      cityDistricts.filter((district) => districts.has(district)),
    listDistrictGroups: () => districtGroups,
    listPlaceGroups,
    listDecades: (): readonly number[] => decades,
    hasUndatedPlaces,
    listPlaces: (): readonly Place[] => places,
    listImages: () =>
      [...content.media]
        .sort((first, second) => compareTime(first.time, second.time))
        .map((image) => ({
          image,
          place: resolveId(placesById, image.placeId),
        })),
    findPlaceBySlug: (slug: string) => slugs.get(slug),
    searchPlaces(query: string, filters: PlaceFilters = {}): readonly Place[] {
      const normalized = normalize(query);
      const tokens = query.normalize("NFKC").trim().split(/\s+/).map(normalize);
      return searchIndex
        .filter(({ place, terms, decades, districtGroups, hasImages }) => {
          const categoryMatches =
            !filters.category || filters.category === place.category;
          const dateMatches =
            filters.decade === undefined ||
            (filters.decade === "undated"
              ? decades.size === 0
              : decades.has(filters.decade));
          const contains = (value: string) =>
            terms.some((term) => term.includes(value));
          return (
            categoryMatches &&
            (!filters.district ||
              place.districts?.includes(filters.district)) &&
            (!filters.districtGroup ||
              districtGroups.includes(filters.districtGroup)) &&
            dateMatches &&
            (!filters.withImages || hasImages) &&
            (contains(normalized) || tokens.every(contains))
          );
        })
        .map(({ place }) => place);
    },
    listEvents: (place: Place) =>
      resolveIds(events, place.eventIds).sort((a, b) =>
        compareTime(a.time, b.time),
      ),
    readComparisons: (place: Place) =>
      (place.comparisons ?? []).map((pair) => ({
        ...pair,
        older: resolveId(media, pair.olderMediaId),
        newer: resolveId(media, pair.newerMediaId),
      })),
    listEventRelations: (event: Event) =>
      (event.relatedEvents ?? []).map((relation) => {
        const target = resolveId(events, relation.eventId);
        return {
          ...relation,
          event: target,
          place: resolveId(placesById, target.placeId),
        };
      }),
    listMedia: (place: Place) =>
      resolveIds(media, place.mediaIds).sort((a, b) =>
        compareTime(a.time, b.time),
      ),
    listSources: (ids: readonly string[]) => resolveIds(sources, ids),
  };
}

export type PlaceRepository = ReturnType<typeof createRepository>;

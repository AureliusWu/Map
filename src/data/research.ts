import type { City, TimeRange } from "../domain/schema.ts";
import type { Content } from "./validate.ts";

export const researchKinds = [
  "place",
  "event",
  "image",
  "story",
  "source",
] as const;
export type ResearchKind = (typeof researchKinds)[number];

export type ResearchRecord = {
  id: string;
  kind: ResearchKind;
  title: string;
  href: string;
  placeId?: string;
  description?: string;
  time?: TimeRange;
  keywords?: string[];
  sourceIds: string[];
};

type LinkKind =
  | "event-place"
  | "image-place"
  | "story-place"
  | "story-event"
  | "supported-by"
  | "related-event";

export type ResearchLink = {
  from: string;
  to: string;
  kind: LinkKind;
  note?: string;
  sourceIds: string[];
};

export function researchDataPath(cityId: string) {
  return `/data/${cityId}/research-v1.json`;
}

export function createResearchData(city: City, content: Content) {
  const records: ResearchRecord[] = [];
  const links: ResearchLink[] = [];
  const places = new Map(
    content.places
      .filter((place) => place.verificationStatus === "verified")
      .map((place) => [place.id, place]),
  );
  const events = new Map(
    content.events
      .filter(
        (event) =>
          event.verificationStatus === "verified" && places.has(event.placeId),
      )
      .map((event) => [event.id, event]),
  );
  const placeTerms = new Map<string, string[]>();

  for (const place of places.values()) {
    const keywords = [
      place.name,
      ...place.aliases,
      ...place.historicalNames.map(({ name }) => name),
      ...(place.districts ?? []),
    ];
    placeTerms.set(place.id, keywords);
    records.push({
      id: place.id,
      kind: "place",
      title: place.name,
      href: `/place/${place.slug}`,
      description: place.summary,
      ...(place.recordedPeriod ? { time: place.existence } : {}),
      keywords,
      sourceIds: place.sourceIds,
    });
  }

  for (const event of events.values()) {
    const place = places.get(event.placeId)!;
    records.push({
      id: event.id,
      kind: "event",
      title: event.title,
      href: `/place/${place.slug}#event-${event.id}`,
      placeId: place.id,
      description: event.description,
      time: event.time,
      keywords: placeTerms.get(place.id)!,
      sourceIds: event.sourceIds,
    });
    links.push({
      from: event.id,
      to: place.id,
      kind: "event-place",
      sourceIds: event.sourceIds,
    });
    for (const relation of event.relatedEvents ?? []) {
      if (events.has(relation.eventId)) {
        links.push({
          from: event.id,
          to: relation.eventId,
          kind: "related-event",
          note: relation.note,
          sourceIds: relation.sourceIds,
        });
      }
    }
  }

  for (const image of content.media) {
    const place = places.get(image.placeId);
    if (!place) continue;
    records.push({
      id: image.id,
      kind: "image",
      title: image.title,
      href: `/place/${place.slug}#media-${image.id}`,
      placeId: place.id,
      ...(image.attribution ? { description: image.attribution } : {}),
      time: image.time,
      keywords: placeTerms.get(place.id)!,
      sourceIds: image.sourceIds,
    });
    links.push({
      from: image.id,
      to: place.id,
      kind: "image-place",
      sourceIds: image.sourceIds,
    });
  }

  for (const story of content.stories) {
    if (
      !story.steps.every(
        (step) =>
          places.has(step.placeId) &&
          step.eventIds.every((id) => events.has(id)),
      )
    )
      continue;
    const sourceIds = new Set<string>();
    for (const step of story.steps) {
      const stepSources = new Set<string>();
      for (const id of step.eventIds) {
        const eventSources = events.get(id)!.sourceIds;
        eventSources.forEach((sourceId) => {
          stepSources.add(sourceId);
          sourceIds.add(sourceId);
        });
        links.push({
          from: story.id,
          to: id,
          kind: "story-event",
          sourceIds: eventSources,
        });
      }
      links.push({
        from: story.id,
        to: step.placeId,
        kind: "story-place",
        sourceIds: [...stepSources],
      });
    }
    records.push({
      id: story.id,
      kind: "story",
      title: story.title,
      href: `/stories/${story.slug}`,
      description: story.summary,
      sourceIds: [...sourceIds],
    });
  }

  for (const record of records) {
    for (const id of record.sourceIds) {
      links.push({
        from: record.id,
        to: id,
        kind: "supported-by",
        sourceIds: [id],
      });
    }
  }
  const cited = new Set(links.flatMap((link) => link.sourceIds));
  for (const source of content.sources) {
    if (!cited.has(source.id)) continue;
    records.push({
      id: source.id,
      kind: "source",
      title: source.title,
      href: source.url,
      description: [source.institution, source.archiveId, source.notes]
        .filter(Boolean)
        .join(" · "),
      keywords: [
        source.institution,
        ...(source.archiveId ? [source.archiveId] : []),
      ],
      sourceIds: [],
    });
  }
  return {
    format: "chronomap-research",
    schemaVersion: 1,
    city,
    records,
    links,
  } as const;
}

export type ResearchData = ReturnType<typeof createResearchData>;

function normalize(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("zh-CN");
}

const yearPattern =
  /(?<!\d)([1-9]\d{3})(?:年?\s*[-–—至到]\s*([1-9]\d{3}))?年?(?!\d)/u;

export function createResearchIndex(data: ResearchData) {
  const byId = new Map(data.records.map((record) => [record.id, record]));
  const adjacent = new Map<string, ResearchLink[]>();
  for (const link of data.links) {
    for (const id of [link.from, link.to]) {
      const matches = adjacent.get(id);
      if (matches) matches.push(link);
      else adjacent.set(id, [link]);
    }
  }
  const entries = data.records.map((record) => ({
    record,
    title: normalize(record.title),
    keywords: normalize((record.keywords ?? []).join(" ")),
    description: normalize(record.description ?? ""),
  }));

  return {
    find: (id: string) => byId.get(id),
    neighbors(id: string) {
      const seen = new Map<
        string,
        { record: ResearchRecord; link: ResearchLink; outgoing: boolean }
      >();
      for (const link of adjacent.get(id) ?? []) {
        const outgoing = link.from === id;
        const record = byId.get(outgoing ? link.to : link.from);
        if (!record) continue;
        const key = `${link.kind}/${record.id}`;
        if (outgoing || !seen.has(key))
          seen.set(key, { record, link, outgoing });
      }
      return [...seen.values()];
    },
    search(query: string, kind?: ResearchKind) {
      const normalized = normalize(query).trim();
      const dates = normalized.match(yearPattern);
      const start = dates ? Number(dates[1]) : undefined;
      const end = dates ? Number(dates[2] ?? dates[1]) : undefined;
      const words = normalized
        .replace(yearPattern, " ")
        .split(/[\s,，、。/]+/)
        .filter(Boolean);
      const ranked: { record: ResearchRecord; score: number }[] = [];
      for (const { record, title, keywords, description } of entries) {
        if (kind && record.kind !== kind) continue;
        if (start !== undefined && end !== undefined) {
          const time = record.time;
          if (
            start > end ||
            !time ||
            time.precision === "unknown" ||
            time.startYear > end ||
            (time.endYear ?? time.startYear) < start
          )
            continue;
        }
        const scores = words.map((word) =>
          title === word
            ? 8
            : title.includes(word)
              ? 4
              : keywords.includes(word)
                ? 2
                : description.includes(word)
                  ? 1
                  : 0,
        );
        if (scores.includes(0)) continue;
        ranked.push({
          record,
          score: scores.reduce<number>((total, score) => total + score, 0),
        });
      }
      return ranked
        .sort(
          (a, b) =>
            b.score - a.score ||
            a.record.title.localeCompare(b.record.title, "zh-CN"),
        )
        .map(({ record }) => record);
    },
  };
}

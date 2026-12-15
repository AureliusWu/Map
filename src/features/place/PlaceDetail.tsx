import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Clock3,
  ImageOff,
  MapPin,
} from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation, useParams, type To } from "react-router";
import type { PlaceRepository } from "../../data/repository";
import type { Source, Story } from "../../domain/schema";
import { formatTime } from "../../domain/time";
import {
  categoryLabels,
  sourceLabels,
  statusLabels,
} from "../../shared/labels";
import { NotFound } from "../../shared/NotFound";
import { PageMeta } from "../../shared/PageMeta";
import { CopyPageLink } from "../../shared/CopyPageLink";
import { ArchiveImage, ArchiveReference } from "../media/ArchiveImage";
import { PhotoComparisons } from "./PhotoComparisons";
import { ContributionForm } from "./ContributionForm";
import "../../../styles/place-detail.css";

const detailSections = [
  { id: "overview-heading", label: "地点概况" },
  { id: "timeline-heading", label: "历史时间轴" },
  { id: "media-heading", label: "资料影像" },
  { id: "sources-heading", label: "资料来源" },
];

function EvidenceLinks({ sources }: { sources: Source[] }) {
  const { search, state } = useLocation();
  return (
    <ul className="event-sources" aria-label="事件出处">
      {sources.map((source) => (
        <li key={source.id}>
          <Link to={{ search, hash: `#source-${source.id}` }} state={state}>
            {source.institution}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function StoryRouteNav({
  story,
  placeId,
  repository,
}: {
  story: Story;
  placeId: string;
  repository: PlaceRepository;
}) {
  const index = story.steps.findIndex((step) => step.placeId === placeId);
  if (index < 0) return null;
  const links = [
    { label: "上一站", step: story.steps[index - 1] },
    { label: "下一站", step: story.steps[index + 1] },
  ];
  return (
    <nav className="story-route-nav" aria-label="专题路线">
      <p>
        {story.title} · 第 {index + 1} / {story.steps.length} 站
      </p>
      <ul>
        {links.map(({ label, step }) => {
          if (!step) return null;
          const { place } = repository.readStoryStep(step);
          return (
            <li key={label}>
              <Link
                className="text-link"
                to={`/place/${place.slug}`}
                state={{ storySlug: story.slug }}
              >
                {label} · {place.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default function PlaceDetail({
  repository,
}: {
  repository: PlaceRepository;
}) {
  const { slug } = useParams();
  const {
    state,
    search,
    hash,
    key,
  }: {
    search: string;
    hash: string;
    key: string;
    state: {
      exploreSearch?: unknown;
      imageSearch?: unknown;
      imageId?: unknown;
      researchSearch?: unknown;
      storySlug?: string;
    } | null;
  } = useLocation();
  const exploreSearch =
    typeof state?.exploreSearch === "string" ? state.exploreSearch : "";
  const imageSearch =
    typeof state?.imageSearch === "string" ? state.imageSearch : undefined;
  const place = slug ? repository.findPlaceBySlug(slug) : undefined;
  useEffect(() => {
    const id = hash.slice(1);
    if (
      !place ||
      (!/^(?:event-|media-|source-)/.test(id) &&
        !detailSections.some((section) => section.id === id))
    )
      return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(id);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, key, place]);
  if (!place) return <NotFound place />;

  const mapPosition =
    place.location && place.location.accuracy !== "unknown"
      ? place.location
      : (place.amapReference ?? place.location);
  const story = state?.storySlug
    ? repository.findStoryBySlug(state.storySlug)
    : undefined;
  const media = repository.listMedia(place);
  let back: { label: string; to: To } = {
    label: "返回地点档案",
    to: { pathname: "/", search: exploreSearch },
  };
  if (story) {
    back = { label: "返回专题", to: `/stories/${story.slug}` };
  } else if (typeof state?.researchSearch === "string") {
    back = {
      label: "返回史料研究",
      to: {
        pathname: "/research",
        search: state.researchSearch,
        hash: "#research-focus",
      },
    };
  } else if (imageSearch !== undefined) {
    const image = media.find(({ id }) => id === state?.imageId);
    back = {
      label: "返回影像馆",
      to: {
        pathname: "/images",
        search: imageSearch,
        hash: image ? `#gallery-image-${image.id}` : "",
      },
    };
  }
  const events = repository.listEvents(place);
  const cover = media.find(
    (entry) => entry.type === "image" && entry.reuseAllowed && entry.localPath,
  );
  const districtGroups = repository.listPlaceGroups(place);
  const sources = repository.listSources([
    ...new Set([
      ...place.sourceIds,
      ...place.historicalNames.flatMap((name) => name.sourceIds),
      ...(place.location?.sourceIds ?? []),
      ...(place.amapReference?.sourceIds ?? []),
      ...events.flatMap((event) => [
        ...event.sourceIds,
        ...(event.relatedEvents ?? []).flatMap(({ sourceIds }) => sourceIds),
      ]),
      ...media.flatMap((entry) => entry.sourceIds),
    ]),
  ]);

  return (
    <div className="container detail-page">
      <PageMeta
        title={`${place.name} · 时光地图`}
        description={place.summary}
      />
      <Link className="back-link text-link" to={back.to}>
        <ArrowLeft size={17} aria-hidden="true" /> {back.label}
      </Link>
      <section
        className="detail-hero archive-cover"
        data-has-cover={Boolean(cover) || undefined}
        aria-labelledby="place-title"
      >
        <div className="archive-cover-copy">
          <p className="section-kicker">
            {[
              ...districtGroups.map(({ name }) => name),
              categoryLabels[place.category],
            ].join(" · ")}
          </p>
          <h1 id="place-title">{place.name}</h1>
          <p className="detail-summary">{place.summary}</p>
          {place.address && (
            <p className="archive-cover-address">
              <MapPin size={16} aria-hidden="true" />
              {place.address}
            </p>
          )}
          <div className="detail-meta">
            <span className="verification">
              <span
                className={`dot dot-${place.verificationStatus}`}
                aria-hidden="true"
              />
              {statusLabels[place.verificationStatus]}
            </span>
            {place.lastVerifiedAt && (
              <span>
                核阅日期{" "}
                <time dateTime={place.lastVerifiedAt}>
                  {place.lastVerifiedAt}
                </time>
              </span>
            )}
          </div>
        </div>
        {cover?.localPath && (
          <Link
            className="archive-cover-image"
            to={{ search, hash: `#media-${cover.id}` }}
            state={state}
          >
            <img
              src={`${import.meta.env.BASE_URL}${cover.localPath.replace(/^\//, "")}`}
              width={cover.width}
              height={cover.height}
              alt=""
              decoding="async"
            />
            <span>
              {cover.title}
              <ArrowUpRight size={16} aria-hidden="true" />
            </span>
          </Link>
        )}
      </section>
      <div className="archive-detail-bar">
        <nav className="archive-detail-nav" aria-label="本档案目录">
          {detailSections.map(({ id, label }) => (
            <Link key={id} to={{ search, hash: `#${id}` }} state={state}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="detail-actions">
          <CopyPageLink key={place.slug} path={`/place/${place.slug}`} />
          {place.verificationStatus === "verified" && (
            <Link className="text-link" to={`/research?record=${place.id}`}>
              查看关联资料 <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      {story && (
        <StoryRouteNav
          story={story}
          placeId={place.id}
          repository={repository}
        />
      )}
      <div className="detail-grid">
        <div className="detail-main">
          <section
            className="place-overview"
            aria-labelledby="overview-heading"
          >
            <h2 id="overview-heading" tabIndex={-1}>
              地点概况
            </h2>
            <p>{place.description}</p>
            {(place.districts || place.recordedPeriod) && (
              <dl className="historical-names archive-facts">
                {districtGroups.length > 0 && (
                  <div>
                    <dt>档案分区</dt>
                    <dd>{districtGroups.map(({ name }) => name).join("、")}</dd>
                  </div>
                )}
                {place.districts && (
                  <div>
                    <dt>所在区</dt>
                    <dd>{place.districts.join("、")}</dd>
                  </div>
                )}
                {place.recordedPeriod && (
                  <div>
                    <dt>名录记载年代</dt>
                    <dd>{place.recordedPeriod}</dd>
                  </div>
                )}
              </dl>
            )}
            {place.historicalNames.length > 0 && (
              <dl className="historical-names">
                {place.historicalNames.map((name) => (
                  <div key={name.name}>
                    <dt>旧称 · {name.name}</dt>
                    <dd>
                      {formatTime(name.time)}
                      <EvidenceLinks
                        sources={repository.listSources(name.sourceIds)}
                      />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {mapPosition && (
              <dl className="historical-names">
                <div>
                  <dt>地图位置</dt>
                  <dd>
                    {mapPosition.accuracy === "approximate" && (
                      <strong>参考点 · </strong>
                    )}
                    {mapPosition.notes}
                    <EvidenceLinks
                      sources={repository.listSources(mapPosition.sourceIds)}
                    />
                    {place.amapReference && (
                      <a
                        className="text-link"
                        href={`https://www.amap.com/place/${place.amapReference.poiId}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        在高德查看 <ArrowUpRight size={16} aria-hidden="true" />
                      </a>
                    )}
                  </dd>
                </div>
              </dl>
            )}
          </section>
          <PhotoComparisons comparisons={repository.readComparisons(place)} />
          <section
            className="archive-chronology"
            aria-labelledby="timeline-heading"
          >
            <h2
              className="detail-section-title"
              id="timeline-heading"
              tabIndex={-1}
            >
              <Clock3 size={22} aria-hidden="true" /> 历史时间轴
            </h2>
            {events.length ? (
              <ol className="timeline">
                {events.map((event) => (
                  <li key={event.id} id={`event-${event.id}`} tabIndex={-1}>
                    <p className="timeline-date">{formatTime(event.time)}</p>
                    <div className="archive-event-copy">
                      <h3>{event.title}</h3>
                      {event.verificationStatus !== "verified" && (
                        <span className="verification">
                          {statusLabels[event.verificationStatus]}
                        </span>
                      )}
                      <p className="event-description">{event.description}</p>
                      <EvidenceLinks
                        sources={repository.listSources(event.sourceIds)}
                      />
                      {repository.listEventRelations(event).map((relation) => (
                        <div className="event-relation" key={relation.eventId}>
                          <p>
                            关联事件 ·{" "}
                            <Link
                              className="text-link"
                              to={`/place/${relation.place.slug}#event-${relation.eventId}`}
                              state={state}
                            >
                              {relation.event.title}
                            </Link>
                          </p>
                          <p>{relation.note}</p>
                          <EvidenceLinks
                            sources={repository.listSources(relation.sourceIds)}
                          />
                        </div>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p>暂无已收录的历史事件。</p>
            )}
          </section>
        </div>
        <aside className="detail-aside" aria-label="影像与来源">
          <section
            className="paper-panel archive-evidence-panel"
            aria-labelledby="sources-heading"
          >
            <h2
              className="detail-section-title"
              id="sources-heading"
              tabIndex={-1}
            >
              <BookOpen size={20} aria-hidden="true" /> 资料来源
            </h2>
            <ol className="source-list">
              {sources.map((source) => (
                <li
                  id={`source-${source.id}`}
                  key={source.id}
                  tabIndex={-1}
                  data-active-fragment={
                    hash === `#source-${source.id}` || undefined
                  }
                >
                  <span className="source-type">
                    {sourceLabels[source.type]}
                  </span>
                  <h3>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.title}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  </h3>
                  <p>{source.institution}</p>
                  <p>
                    访问日期{" "}
                    <time dateTime={source.accessedAt}>
                      {source.accessedAt}
                    </time>
                  </p>
                  {source.archiveId && <p>档案号或文号 {source.archiveId}</p>}
                  {source.notes && (
                    <p className="source-notes">{source.notes}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>
          <section
            className="paper-panel archive-media-panel"
            aria-labelledby="media-heading"
          >
            <h2 id="media-heading" tabIndex={-1}>
              资料影像
            </h2>
            {media.length ? (
              <div className="media-grid">
                {media.map((image) =>
                  image.reuseAllowed && image.localPath ? (
                    <ArchiveImage key={image.id} image={image} />
                  ) : (
                    <ArchiveReference
                      key={image.id}
                      image={image}
                      source={repository.listSources(image.sourceIds)[0]}
                    />
                  ),
                )}
              </div>
            ) : (
              <div className="media-empty">
                <ImageOff size={23} strokeWidth={1.5} aria-hidden="true" />
                资料图片待补充
              </div>
            )}
          </section>
          <ContributionForm key={place.id} placeId={place.id} />
        </aside>
      </div>
    </div>
  );
}

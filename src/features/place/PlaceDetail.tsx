import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Clock3,
  ImageOff,
  MapPin,
} from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router";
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
import { PhotoComparisons } from "./PhotoComparisons";
import { ContributionForm } from "./ContributionForm";

function EvidenceLinks({ sources }: { sources: Source[] }) {
  return (
    <ul className="event-sources" aria-label="事件出处">
      {sources.map((source) => (
        <li key={source.id}>
          <a href={`#source-${source.id}`}>{source.institution}</a>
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
    hash,
  }: {
    hash: string;
    state: { exploreSearch?: unknown; storySlug?: string } | null;
  } = useLocation();
  const exploreSearch =
    typeof state?.exploreSearch === "string" ? state.exploreSearch : "";
  const place = slug ? repository.findPlaceBySlug(slug) : undefined;
  useEffect(() => {
    if (!place || !hash.startsWith("#event-")) return;
    const frame = requestAnimationFrame(() => {
      const event = document.getElementById(hash.slice(1));
      event?.focus({ preventScroll: true });
      event?.scrollIntoView();
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, place]);
  if (!place) return <NotFound place />;

  const mapPosition =
    place.location && place.location.accuracy !== "unknown"
      ? place.location
      : (place.amapReference ?? place.location);
  const story = state?.storySlug
    ? repository.findStoryBySlug(state.storySlug)
    : undefined;
  const events = repository.listEvents(place);
  const media = repository.listMedia(place);
  const images = media.filter((entry) => entry.reuseAllowed && entry.localPath);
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
      <Link
        className="back-link text-link"
        to={
          story
            ? `/stories/${story.slug}`
            : { pathname: "/", search: exploreSearch }
        }
      >
        <ArrowLeft size={17} aria-hidden="true" />{" "}
        {story ? "返回专题" : "返回地点档案"}
      </Link>
      <section className="detail-hero" aria-labelledby="place-title">
        <p className="section-kicker">{categoryLabels[place.category]}</p>
        <h1 id="place-title">{place.name}</h1>
        <p className="detail-summary">{place.summary}</p>
        <div className="detail-meta">
          {place.address && (
            <span>
              <MapPin size={16} aria-hidden="true" />
              {place.address}
            </span>
          )}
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
      </section>
      <CopyPageLink key={place.slug} path={`/place/${place.slug}`} />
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
            <h2 id="overview-heading">地点概况</h2>
            <p>{place.description}</p>
            {(place.districts || place.recordedPeriod) && (
              <dl className="historical-names">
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
                  </dd>
                </div>
              </dl>
            )}
          </section>
          <PhotoComparisons comparisons={repository.readComparisons(place)} />
          <section aria-labelledby="timeline-heading">
            <h2 className="detail-section-title" id="timeline-heading">
              <Clock3 size={22} aria-hidden="true" /> 历史时间轴
            </h2>
            {events.length ? (
              <ol className="timeline">
                {events.map((event) => (
                  <li key={event.id} id={`event-${event.id}`} tabIndex={-1}>
                    <p className="timeline-date">{formatTime(event.time)}</p>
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
                  </li>
                ))}
              </ol>
            ) : (
              <p>暂无已收录的历史事件。</p>
            )}
          </section>
        </div>
        <aside className="detail-aside" aria-label="影像与来源">
          <section className="paper-panel" aria-labelledby="media-heading">
            <h2 id="media-heading">资料影像</h2>
            {images.length ? (
              <div className="media-grid">
                {images.map((image) => (
                  <figure key={image.id}>
                    <img
                      src={image.localPath}
                      alt={image.title}
                      loading="lazy"
                      width={image.width}
                      height={image.height}
                      decoding="async"
                    />
                    <figcaption>
                      <strong>{image.title}</strong>
                      <span>拍摄年代 · {formatTime(image.time)}</span>
                      <span>
                        {image.attribution} ·{" "}
                        {image.licenseUrl ? (
                          <a
                            className="text-link"
                            href={image.licenseUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {image.license}
                          </a>
                        ) : (
                          image.license
                        )}
                      </span>
                      {image.modifications && (
                        <span>{image.modifications}</span>
                      )}
                      <a
                        className="text-link"
                        href={image.referenceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        查看原图与许可
                      </a>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className="media-empty">
                <ImageOff size={23} strokeWidth={1.5} aria-hidden="true" />
                资料图片待补充
              </div>
            )}
          </section>
          <section className="paper-panel" aria-labelledby="sources-heading">
            <h2 className="detail-section-title" id="sources-heading">
              <BookOpen size={20} aria-hidden="true" /> 资料来源
            </h2>
            <ol className="source-list">
              {sources.map((source) => (
                <li id={`source-${source.id}`} key={source.id} tabIndex={-1}>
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
          <ContributionForm key={place.id} placeId={place.id} />
        </aside>
      </div>
    </div>
  );
}

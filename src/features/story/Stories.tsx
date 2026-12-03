import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router";
import { city } from "../../data/content";
import type { PlaceRepository } from "../../data/repository";
import { formatTime } from "../../domain/time";
import { NotFound } from "../../shared/NotFound";
import { PageMeta } from "../../shared/PageMeta";
import { CopyPageLink } from "../../shared/CopyPageLink";
import { StoryVisit } from "./StoryVisit";

export default function Stories({
  repository,
}: {
  repository: PlaceRepository;
}) {
  const { slug } = useParams();
  if (!slug) {
    return (
      <div className="container prose-page story-page">
        <PageMeta
          title={`${city.name}专题 · 时光地图`}
          description={`沿主题阅读${city.name}的建筑、街道与史料。`}
        />
        <h1>{city.name}专题</h1>
        <p>沿几处地点和它们的时间线，阅读{city.name}的城市档案。</p>
        <ul className="story-list">
          {repository.listStories().map((story) => (
            <li className="paper-panel" key={story.id}>
              <h2>
                <Link to={`/stories/${story.slug}`}>
                  {story.title} <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </h2>
              <p>{story.summary}</p>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const story = repository.findStoryBySlug(slug);
  if (!story) return <NotFound />;
  const start = repository.findPlaceBySlug("jianghan-customs-museum");
  const end = repository.findPlaceBySlug("hankou-water-tower");

  return (
    <article className="container prose-page story-page">
      <PageMeta
        title={`${story.title} · 时光地图`}
        description={story.summary}
      />
      <Link className="back-link text-link" to="/stories">
        <ArrowLeft size={17} aria-hidden="true" /> 返回专题
      </Link>
      <h1>{story.title}</h1>
      <p className="intro-copy">{story.summary}</p>
      <CopyPageLink key={story.slug} path={`/stories/${story.slug}`} />
      {story.slug === "riverfront-customs-and-banks" && start && end && (
        <StoryVisit from={start} to={end} />
      )}
      <ol className="story-list story-steps">
        {story.steps.map((step) => {
          const { place, events } = repository.readStoryStep(step);
          return (
            <li className="paper-panel" key={place.id}>
              <h2>
                <Link
                  to={`/place/${place.slug}`}
                  state={{ storySlug: story.slug }}
                >
                  {place.name} <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </h2>
              <p>{step.prompt}</p>
              <ul className="story-evidence">
                {events.map((event) => (
                  <li key={event.id}>
                    <p>
                      <span className="timeline-date">
                        {formatTime(event.time)}
                      </span>{" "}
                      · {event.title}
                    </p>
                    <p>{event.description}</p>
                    <ul className="event-sources" aria-label="史料出处">
                      {repository.listSources(event.sourceIds).map((source) => (
                        <li key={source.id}>
                          <a href={source.url} target="_blank" rel="noreferrer">
                            {source.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

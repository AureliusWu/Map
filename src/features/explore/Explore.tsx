import {
  ArrowUpRight,
  Building2,
  Droplets,
  Landmark,
  MapPin,
  Search,
  X,
} from "lucide-react";
import { useRef } from "react";
import { Link, useSearchParams } from "react-router";
import type { PlaceRepository } from "../../data/repository";
import type { Place } from "../../domain/schema";
import { formatTime } from "../../domain/time";
import { mapAdapter } from "../../map/adapter";
import { MapPanel } from "../../map/MapPanel";
import { categoryLabels, statusLabels } from "../../shared/labels";
import { PageMeta } from "../../shared/PageMeta";

const icons = {
  museum: Landmark,
  infrastructure: Droplets,
  district: Building2,
};

function PlaceCard({
  place,
  repository,
}: {
  place: Place;
  repository: PlaceRepository;
}) {
  const Icon = icons[place.category];
  const firstDatedEvent = repository
    .listEvents(place)
    .find(({ time }) => time.precision !== "unknown");
  const firstRecord = formatTime(firstDatedEvent?.time ?? place.existence);

  return (
    <li>
      <article className="place-card">
        <div className={`category-icon category-${place.category}`}>
          <Icon size={23} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <div className="card-body">
          <div className="card-meta">
            <span>{categoryLabels[place.category]}</span>
            <span className="meta-dot" aria-hidden="true" />
            <span>{firstRecord}</span>
          </div>
          <h3>
            <Link to={`/place/${place.slug}`}>{place.name}</Link>
          </h3>
          <p>{place.summary}</p>
          <span className="verification">
            <span
              className={`dot dot-${place.verificationStatus}`}
              aria-hidden="true"
            />
            {statusLabels[place.verificationStatus]}
          </span>
        </div>
        <ArrowUpRight
          className="card-arrow"
          size={20}
          strokeWidth={1.7}
          aria-hidden="true"
        />
      </article>
    </li>
  );
}

export function Explore({ repository }: { repository: PlaceRepository }) {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const places = repository.searchPlaces(query);
  const searchInput = useRef<HTMLInputElement>(null);

  function updateQuery(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("q", value);
    else next.delete("q");
    setParams(next, { replace: true });
  }

  function clearSearch() {
    updateQuery("");
    searchInput.current?.focus();
  }

  return (
    <div className="container explore-page">
      <PageMeta
        title="时光地图 · 武汉城市档案"
        description="从江岸到老汉口街巷，查阅武汉地点档案、历史时间线与来源。"
      />
      <section className="hero" aria-labelledby="hero-title">
        <div className="section-kicker flex items-center gap-2">
          <MapPin size={16} strokeWidth={1.8} aria-hidden="true" />
          武汉 · 汉口
        </div>
        <h1 id="hero-title">
          从一处地点，
          <br className="mobile-break" />
          读一座城<span>。</span>
        </h1>
        <p>从江岸到老汉口街巷，循着地点的时间线，查阅武汉的城市档案。</p>
      </section>
      <div className="explore-grid">
        <section className="directory" aria-labelledby="directory-title">
          <div className="directory-header flex items-end justify-between gap-3">
            <h2 id="directory-title">地点档案</h2>
            <span role="status" className="result-count">
              {places.length} 个地点
            </span>
          </div>
          <div role="search" aria-label="地点搜索" className="search-field">
            <Search size={20} strokeWidth={1.7} aria-hidden="true" />
            <input
              ref={searchInput}
              type="search"
              aria-label="搜索地点或旧称"
              placeholder="搜索地点或旧称，例如「江汉关」"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
            />
            {query && (
              <button type="button" onClick={clearSearch} aria-label="清空搜索">
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          {places.length > 0 ? (
            <ul className="place-list">
              {places.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  repository={repository}
                />
              ))}
            </ul>
          ) : (
            <div className="empty-results">
              <h3>{query.trim() ? "没有找到匹配的地点" : "暂无地点档案"}</h3>
              {query.trim() && (
                <p>
                  试试地点简称或旧称，或
                  <button
                    type="button"
                    className="text-link"
                    onClick={clearSearch}
                  >
                    查看全部地点
                  </button>
                  。
                </p>
              )}
            </div>
          )}
        </section>
        {mapAdapter.mode === "list-only" && <MapPanel adapter={mapAdapter} />}
      </div>
    </div>
  );
}

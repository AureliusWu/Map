import {
  ArrowUpRight,
  Building2,
  Droplets,
  Landmark,
  MapPin,
  Milestone,
  House,
  Search,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { city } from "../../data/content";
import type { DecadeFilter, PlaceRepository } from "../../data/repository";
import type { Place } from "../../domain/schema";
import { formatDecade, formatTime } from "../../domain/time";
import { mapAdapter, type MapScope } from "../../map/adapter";
import { MapPanel } from "../../map/MapPanel";
import { categoryLabels, statusLabels } from "../../shared/labels";
import { PageMeta } from "../../shared/PageMeta";

const icons = {
  museum: Landmark,
  infrastructure: Droplets,
  district: Building2,
  architecture: House,
  site: Milestone,
};

const categories = Object.keys(categoryLabels) as Place["category"][];

function PlaceCard({
  place,
  repository,
  exploreSearch,
  selected,
  locate,
}: {
  place: Place;
  repository: PlaceRepository;
  exploreSearch: string;
  selected: boolean;
  locate: (() => void) | null;
}) {
  const Icon = icons[place.category];
  const firstDatedEvent = repository
    .listEvents(place)
    .find(({ time }) => time.precision !== "unknown");
  const firstRecord =
    place.recordedPeriod ??
    formatTime(firstDatedEvent?.time ?? place.existence);

  return (
    <li>
      <article className="place-card" data-selected={selected || undefined}>
        <div className={`category-icon category-${place.category}`}>
          <Icon size={23} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <div className="card-body">
          <div className="card-meta">
            <span>{categoryLabels[place.category]}</span>
            {place.districts && <span>{place.districts.join("、")}</span>}
            <span className="meta-dot" aria-hidden="true" />
            <span>{firstRecord}</span>
          </div>
          <h3>
            <Link to={`/place/${place.slug}`} state={{ exploreSearch }}>
              {place.name}
            </Link>
          </h3>
          <p>{place.summary}</p>
          <span className="verification">
            <span
              className={`dot dot-${place.verificationStatus}`}
              aria-hidden="true"
            />
            {statusLabels[place.verificationStatus]}
          </span>
          {locate && (
            <button
              className="locate-place"
              type="button"
              aria-label={`在地图查看${place.name}`}
              aria-pressed={selected}
              onClick={locate}
            >
              <MapPin size={15} aria-hidden="true" /> 在地图查看
            </button>
          )}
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
  const searchInput = useRef<HTMLInputElement>(null);
  const [markerIds, setMarkerIds] = useState<string[] | null>(null);
  const [mapResults, setMapResults] = useState<{
    scope: MapScope;
    ids: string[];
  } | null>(null);
  const rawScope = params.get("view");
  const scope =
    rawScope === "viewport" || rawScope === "nearby" ? rawScope : undefined;
  const rawCategory = params.get("category");
  const rawDecade = params.get("decade");
  const rawDistrict = params.get("district");
  const rawGroup = params.get("town");
  const districtGroups = repository.listDistrictGroups();
  const withImages = params.get("images") === "1";
  const {
    places,
    category,
    decade,
    district,
    group,
    availableDecades,
    districts,
  } = useMemo(() => {
    const category = categories.find((value) => value === rawCategory);
    const availableDecades = repository.listDecades();
    const decade: DecadeFilter | undefined =
      rawDecade === "undated" && repository.hasUndatedPlaces
        ? "undated"
        : availableDecades.find((year) => String(year) === rawDecade);
    const districts = repository.listDistricts();
    const district = districts.find((value) => value === rawDistrict);
    const group = districtGroups.find(({ id }) => id === rawGroup);
    const places = repository.searchPlaces(query, {
      ...(district ? { district } : {}),
      ...(group ? { districtGroup: group.id } : {}),
      ...(category ? { category } : {}),
      ...(decade === undefined ? {} : { decade }),
      withImages,
    });
    return {
      places,
      category,
      decade,
      district,
      group,
      availableDecades,
      districts,
    };
  }, [
    repository,
    query,
    rawCategory,
    rawDecade,
    rawDistrict,
    rawGroup,
    districtGroups,
    withImages,
  ]);
  const timelineOptions: (DecadeFilter | undefined)[] = [
    undefined,
    ...availableDecades,
    ...(repository.hasUndatedPlaces ? (["undated"] as const) : []),
  ];
  const timelineIndex = Math.max(0, timelineOptions.indexOf(decade));
  const timelineLabel =
    decade === "undated"
      ? "年代待核实"
      : decade === undefined
        ? "全部年代"
        : formatDecade(decade);
  const pin = params.get("pin");
  const selected = places.find((place) => place.id === pin);
  const visiblePlaces = useMemo(() => {
    if (!mapResults || mapResults.scope !== scope) return places;
    const byId = new Map(places.map((place) => [place.id, place]));
    return mapResults.ids.flatMap((id) => {
      const place = byId.get(id);
      return place ? [place] : [];
    });
  }, [places, mapResults, scope]);
  const hasFilters = Boolean(
    query.trim() ||
    category ||
    district ||
    group ||
    decade !== undefined ||
    withImages ||
    (scope && mapResults),
  );
  const exploreSearch = params.toString();

  function updateParam(
    name: "q" | "decade" | "category" | "district" | "town" | "images" | "pin",
    value: string,
  ) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "pin") next.delete("pin");
    setParams(next, { replace: true });
  }

  function clearSearch() {
    updateParam("q", "");
    searchInput.current?.focus();
  }

  function locate(place: Place) {
    updateParam("pin", place.id);
    if (window.matchMedia("(max-width: 730px)").matches) {
      document
        .getElementById("explore-map")
        ?.scrollIntoView({ block: "start" });
    }
  }

  function updateScope(nextScope?: MapScope) {
    const next = new URLSearchParams(params);
    if (nextScope) next.set("view", nextScope);
    else next.delete("view");
    setParams(next, { replace: true });
  }

  function resetMap() {
    const next = new URLSearchParams(params);
    next.delete("view");
    next.delete("pin");
    setParams(next, { replace: true });
  }

  return (
    <div className="container explore-page">
      <PageMeta
        title={`时光地图 · ${city.name}城市档案`}
        description={`查阅${city.name}的地点档案、历史时间线与来源。`}
      />
      <section className="hero" aria-labelledby="hero-title">
        <div className="section-kicker flex items-center gap-2">
          <MapPin size={16} strokeWidth={1.8} aria-hidden="true" />
          {city.name} · 城市档案
        </div>
        <h1 id="hero-title">
          从一处地点，
          <br className="mobile-break" />
          读一座城<span>。</span>
        </h1>
        <p>循着街道、建筑与旧影，查阅{city.name}的历史时间线。</p>
        <div className="hero-actions">
          <Link className="text-link" to="/stories">
            从专题开始 <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <Link className="text-link" to="/images">
            浏览影像馆 <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
      <section className="evidence-timeline" aria-label="档案时间轴">
        <label htmlFor="evidence-decade">
          历史档案时间轴 · {timelineLabel}
        </label>
        <input
          id="evidence-decade"
          type="range"
          min={0}
          max={timelineOptions.length - 1}
          step={1}
          value={timelineIndex}
          aria-valuetext={timelineLabel}
          onChange={(event) =>
            updateParam(
              "decade",
              String(timelineOptions[Number(event.target.value)] ?? ""),
            )
          }
        />
        <p>按史料记录年代筛选，不代表地点在其他年代不存在。</p>
      </section>
      <div
        className={`explore-grid${mapAdapter.mode === "map" ? " map-enabled" : ""}`}
      >
        <section className="directory" aria-labelledby="directory-title">
          <div className="directory-header flex items-end justify-between gap-3">
            <h2 id="directory-title">地点档案</h2>
            {mapAdapter.mode === "map" && (
              <a className="text-link mobile-map-jump" href="#explore-map">
                查看地图
              </a>
            )}
            <span role="status" className="result-count">
              {visiblePlaces.length} 个地点
            </span>
          </div>
          <div role="search" aria-label="地点搜索" className="search-field">
            <Search size={20} strokeWidth={1.7} aria-hidden="true" />
            <input
              ref={searchInput}
              type="search"
              aria-label="搜索地点、旧称或事件"
              placeholder="例如「江汉关」或「博物馆开放」"
              value={query}
              onChange={(event) => updateParam("q", event.target.value)}
            />
            {query && (
              <button type="button" onClick={clearSearch} aria-label="清空搜索">
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="directory-filters" aria-label="档案筛选">
            <label>
              档案年代
              <select
                value={decade ?? ""}
                onChange={(event) => updateParam("decade", event.target.value)}
              >
                <option value="">全部年代</option>
                {availableDecades.map((year) => (
                  <option key={year} value={year}>
                    {formatDecade(year)}
                  </option>
                ))}
                {repository.hasUndatedPlaces && (
                  <option value="undated">年代待核实</option>
                )}
              </select>
            </label>
            <label>
              地点类别
              <select
                value={category ?? ""}
                onChange={(event) =>
                  updateParam("category", event.target.value)
                }
              >
                <option value="">全部类别</option>
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {categoryLabels[item]}
                  </option>
                ))}
              </select>
            </label>
            {districtGroups.length > 0 && (
              <label>
                档案分区
                <select
                  value={group?.id ?? ""}
                  onChange={(event) => updateParam("town", event.target.value)}
                >
                  <option value="">全部分区</option>
                  {districtGroups.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              所在区
              <select
                value={district ?? ""}
                onChange={(event) =>
                  updateParam("district", event.target.value)
                }
              >
                <option value="">全部区</option>
                {districts.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="directory-image-filter">
            <input
              type="checkbox"
              checked={withImages}
              onChange={(event) =>
                updateParam("images", event.target.checked ? "1" : "")
              }
            />
            只看有影像的地点
          </label>
          {visiblePlaces.length > 0 ? (
            <ul className="place-list">
              {visiblePlaces.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  repository={repository}
                  exploreSearch={exploreSearch}
                  selected={
                    selected?.id === place.id &&
                    Boolean(markerIds?.includes(place.id))
                  }
                  locate={
                    markerIds?.includes(place.id) ||
                    (markerIds && place.amapReference?.onDemand)
                      ? () => locate(place)
                      : null
                  }
                />
              ))}
            </ul>
          ) : (
            <div className="empty-results">
              <h3>{hasFilters ? "没有找到匹配的地点" : "暂无地点档案"}</h3>
              {hasFilters && (
                <p>
                  更换关键词或筛选条件，或
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      if (scope && mapResults) updateScope();
                      else setParams({}, { replace: true });
                      searchInput.current?.focus();
                    }}
                  >
                    {scope && mapResults ? "清除地图范围筛选" : "查看全部地点"}
                  </button>
                  。
                </p>
              )}
            </div>
          )}
        </section>
        <MapPanel
          adapter={mapAdapter}
          area={`${city.region} · ${city.name}`}
          places={places}
          selected={selected}
          scope={scope}
          onScope={updateScope}
          onScopeIds={(nextScope, ids) =>
            setMapResults(ids ? { scope: nextScope, ids } : null)
          }
          onReset={resetMap}
          onSelect={(id) => updateParam("pin", id ?? "")}
          onMarkers={setMarkerIds}
        />
      </div>
    </div>
  );
}

import {
  ArrowUpRight,
  Building2,
  ChevronDown,
  Droplets,
  Landmark,
  MapPin,
  Milestone,
  SlidersHorizontal,
  House,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { city } from "../../data/content";
import type { DecadeFilter, PlaceRepository } from "../../data/repository";
import type { Place } from "../../domain/schema";
import { formatDecade, formatTime } from "../../domain/time";
import { mapAdapter, type MapScope } from "../../map/adapter";
import { searchDestination } from "../../map/PointDirectory";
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

type FilterKey =
  "town" | "decade" | "district" | "category" | "images" | "view";

const categories = Object.keys(categoryLabels) as Place["category"][];

function PlaceCard({
  place,
  repository,
  exploreSearch,
  selected,
  locate,
  directoryMode,
}: {
  place: Place;
  repository: PlaceRepository;
  exploreSearch: string;
  selected: boolean;
  locate: (() => void) | null;
  directoryMode: boolean;
}) {
  const Icon = icons[place.category];
  const firstDatedEvent = repository
    .listEvents(place)
    .find(({ time }) => time.precision !== "unknown");
  const firstRecord =
    place.recordedPeriod ??
    formatTime(firstDatedEvent?.time ?? place.existence);
  const thumbnail = repository
    .listMedia(place)
    .find(
      (image) =>
        image.type === "image" && image.reuseAllowed && image.localPath,
    );

  return (
    <li>
      <article className="place-card" data-selected={selected || undefined}>
        {thumbnail?.localPath ? (
          <img
            className="place-thumbnail"
            data-thumbnail={`${import.meta.env.BASE_URL}${thumbnail.localPath.slice(1)}`}
            alt=""
            loading="lazy"
            fetchPriority="low"
            decoding="async"
            width={thumbnail.width}
            height={thumbnail.height}
          />
        ) : (
          <div className={`category-icon category-${place.category}`}>
            <Icon size={22} strokeWidth={1.5} aria-hidden="true" />
          </div>
        )}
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
              aria-label={`${directoryMode ? "查看点位" : "在地图查看"}${place.name}`}
              aria-pressed={selected}
              onClick={locate}
            >
              <MapPin size={15} aria-hidden="true" />{" "}
              {directoryMode ? "查看点位" : "在地图查看"}
            </button>
          )}
          {directoryMode && !place.amapReference && (
            <a
              className="locate-place"
              href={searchDestination(place.name)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`在高德搜索同名地点：${place.name}（结果未核对）`}
              title="仅按名称搜索，结果未核对"
            >
              高德搜同名 <ArrowUpRight size={14} aria-hidden="true" />
            </a>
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
  const selectionRef = useRef<(id: string) => void>(null);
  const directory = useRef<HTMLElement>(null);
  const cover = useMemo(() => {
    const bridge = repository.findPlaceBySlug("wuhan-yangtze-bridge");
    return (
      bridge &&
      repository
        .listMedia(bridge)
        .find(
          (image) =>
            image.id === "yangtze-bridge-2007" &&
            image.reuseAllowed &&
            image.localPath,
        )
    );
  }, [repository]);
  const [markers, setMarkerIds] = useState<string[] | null | "failed">(null);
  const directoryMode = mapAdapter.mode === "list-only" || markers === "failed";
  const markerIds = Array.isArray(markers) ? markers : null;
  const [moreFilters, setMoreFilters] = useState<boolean>();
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
  const advancedFilters =
    Number(Boolean(category)) + Number(Boolean(district)) + Number(withImages);
  const advancedOpen = moreFilters ?? advancedFilters > 0;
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
  useEffect(() => {
    const pending = directory.current?.querySelectorAll<HTMLImageElement>(
      "img[data-thumbnail]:not([src])",
    );
    if (!pending?.length) return;

    function load(image: HTMLImageElement) {
      const url = image.dataset.thumbnail;
      if (url) image.src = url;
    }

    if (typeof IntersectionObserver === "undefined") {
      pending.forEach(load);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (
            !entry.isIntersecting ||
            !(entry.target instanceof HTMLImageElement)
          )
            continue;
          load(entry.target);
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "48px" },
    );
    pending.forEach((image) => observer.observe(image));
    return () => observer.disconnect();
  }, [visiblePlaces]);
  const activeFilters: { key: FilterKey; label: string }[] = [];
  if (group) activeFilters.push({ key: "town", label: group.name });
  if (decade !== undefined)
    activeFilters.push({ key: "decade", label: timelineLabel });
  if (category)
    activeFilters.push({ key: "category", label: categoryLabels[category] });
  if (district) activeFilters.push({ key: "district", label: district });
  if (withImages) activeFilters.push({ key: "images", label: "有影像" });
  const scopeActive = scope && mapResults?.scope === scope;
  if (scopeActive)
    activeFilters.push({
      key: "view",
      label: scope === "nearby" ? "附近 2 公里" : "当前视野",
    });
  const hasFilters = query.trim() || activeFilters.length > 0;
  const exploreSearch = params.toString();

  function updateParam(
    name: "q" | Exclude<FilterKey, "view"> | "pin",
    value: string,
  ) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "pin") next.delete("pin");
    setParams(next, { replace: true });
  }

  function clearFilters() {
    const next = new URLSearchParams(params);
    for (const name of [
      "q",
      "town",
      "decade",
      "district",
      "category",
      "images",
      "view",
      "pin",
    ])
      next.delete(name);
    setParams(next, { replace: true });
  }

  function removeFilter(key: FilterKey, button: HTMLButtonElement) {
    // Keep keyboard focus near the results, without opening the mobile keyboard.
    const adjacent = button.previousElementSibling ?? button.nextElementSibling;
    if (activeFilters.length > 1 && adjacent instanceof HTMLButtonElement) {
      adjacent.focus();
    } else {
      directory.current?.focus({ preventScroll: true });
    }
    if (key === "view") updateScope();
    else updateParam(key, "");
  }

  function clearSearch() {
    updateParam("q", "");
    searchInput.current?.focus();
  }

  function locate(place: Place) {
    selectionRef.current?.(place.id);
    updateParam("pin", place.id);
    if (directoryMode || window.matchMedia("(max-width: 800px)").matches) {
      const map = document.getElementById("explore-map");
      if (directoryMode) map?.focus({ preventScroll: true });
      map?.scrollIntoView({ block: "start" });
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
      <section
        className={`explore-intro${cover?.localPath ? " has-cover" : ""}`}
        aria-labelledby="hero-title"
      >
        <div className="explore-intro-copy">
          <div className="explore-intro-index">
            <MapPin size={16} strokeWidth={1.65} aria-hidden="true" />
            {city.region} · {city.name}
          </div>
          <h1 id="hero-title">{city.name}城市档案</h1>
          <p>沿着地点、年代与影像，查阅{city.name}的历史与出处。</p>
          <div className="explore-intro-links">
            <Link to="/stories">
              从专题开始 <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/images">
              浏览影像馆 <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
        {cover?.localPath && (
          <figure className="explore-cover">
            <img
              src={`${import.meta.env.BASE_URL}${cover.localPath.slice(1)}`}
              alt="武汉长江大桥横跨长江，近岸树枝与栏杆在画面前景"
              width={cover.width}
              height={cover.height}
              fetchPriority="high"
              decoding="async"
            />
            <figcaption>
              <span>{cover.title}</span>
              <a
                href={cover.referenceUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`原图与许可 · ${cover.title}`}
              >
                {cover.attribution} · {cover.license}{" "}
                <ArrowUpRight size={12} aria-hidden="true" />
              </a>
            </figcaption>
          </figure>
        )}
      </section>
      <section className="explore-controls" aria-label="筛选武汉档案">
        <div className="explore-control-row">
          <div className="explore-search">
            <label htmlFor="explore-search">搜索档案</label>
            <div role="search" aria-label="地点搜索" className="search-field">
              <Search size={20} strokeWidth={1.7} aria-hidden="true" />
              <input
                ref={searchInput}
                id="explore-search"
                type="search"
                aria-label="搜索地点、旧称或事件"
                placeholder="例如「江汉关」或「博物馆开放」"
                value={query}
                onChange={(event) => updateParam("q", event.target.value)}
              />
              {query && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="清空搜索"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
          <section className="evidence-timeline" aria-label="档案时间轴">
            <label htmlFor="evidence-decade">
              档案时间轴 <strong>{timelineLabel}</strong>
            </label>
            <input
              id="evidence-decade"
              type="range"
              min={0}
              max={timelineOptions.length - 1}
              step={1}
              value={timelineIndex}
              aria-valuetext={timelineLabel}
              aria-describedby="evidence-scope-note"
              onChange={(event) =>
                updateParam(
                  "decade",
                  String(timelineOptions[Number(event.target.value)] ?? ""),
                )
              }
            />
            <p id="evidence-scope-note">
              按史料记录年代筛选，不代表地点在其他年代不存在。
            </p>
          </section>
        </div>
        <div className="explore-refinements">
          <SlidersHorizontal
            className="explore-filter-icon"
            size={17}
            strokeWidth={1.7}
            aria-hidden="true"
          />
          <div className="directory-filters" aria-label="档案筛选">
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
            <button
              type="button"
              className="explore-more-filters"
              aria-expanded={advancedOpen}
              aria-controls="explore-advanced-filters"
              onClick={() => setMoreFilters(!advancedOpen)}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              更多筛选{advancedFilters > 0 && ` · ${advancedFilters} 项`}
              <ChevronDown size={15} aria-hidden="true" />
            </button>
            <div
              id="explore-advanced-filters"
              className="explore-advanced-filters"
              data-open={advancedOpen || undefined}
            >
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
            </div>
          </div>
        </div>
      </section>
      <div className="explore-grid map-enabled">
        <MapPanel
          selectionRef={selectionRef}
          adapter={mapAdapter}
          area={district ?? group?.name ?? city.name}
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
        <section
          className="directory"
          id="explore-directory"
          ref={directory}
          aria-labelledby="directory-title"
          tabIndex={-1}
        >
          <div className="directory-header flex items-center justify-between gap-3">
            <h2 id="directory-title">地点档案</h2>
            <a className="text-link mobile-map-jump" href="#explore-map">
              {directoryMode ? "查看点位" : "查看地图"}
            </a>
            <span role="status" className="result-count">
              {visiblePlaces.length} 个地点
            </span>
          </div>
          {activeFilters.length > 0 && (
            <div
              className="active-filters"
              role="group"
              aria-label="已选筛选条件"
            >
              {activeFilters.map(({ key, label }) => (
                <button
                  type="button"
                  key={key}
                  aria-label={`移除筛选：${label}`}
                  onClick={(event) => removeFilter(key, event.currentTarget)}
                >
                  {label}
                  <X size={14} aria-hidden="true" />
                </button>
              ))}
              {(activeFilters.length > 1 || query.trim()) && (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    clearFilters();
                    directory.current?.focus({ preventScroll: true });
                  }}
                >
                  清空全部条件
                </button>
              )}
            </div>
          )}
          {visiblePlaces.length > 0 ? (
            <ul className="place-list">
              {visiblePlaces.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  repository={repository}
                  exploreSearch={exploreSearch}
                  directoryMode={directoryMode}
                  selected={
                    selected?.id === place.id &&
                    (directoryMode
                      ? Boolean(place.amapReference)
                      : Boolean(markerIds?.includes(place.id)))
                  }
                  locate={
                    (directoryMode && place.amapReference) ||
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
                      if (scopeActive) updateScope();
                      else clearFilters();
                      searchInput.current?.focus();
                    }}
                  >
                    {scopeActive ? "清除地图范围筛选" : "查看全部地点"}
                  </button>
                  。
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

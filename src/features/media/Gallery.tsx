import { ArrowUpRight, BookOpen, Search } from "lucide-react";
import {
  type MouseEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { city } from "../../data/content";
import type { PlaceRepository } from "../../data/repository";
import { evidenceDecade, formatDecade } from "../../domain/time";
import { PageMeta } from "../../shared/PageMeta";
import { ArchiveImage, ArchiveReference } from "./ArchiveImage";
import "../../../styles/gallery.css";

const kinds = [
  { id: "", name: "全部" },
  { id: "photos", name: "站内照片" },
  { id: "archives", name: "馆藏与史料" },
] as const;

function hasLocalPhoto({
  image,
}: ReturnType<PlaceRepository["listImages"]>[number]) {
  return Boolean(image.reuseAllowed && image.localPath);
}

export default function Gallery({
  repository,
}: {
  repository: PlaceRepository;
}) {
  const [params, setParams] = useSearchParams();
  const { hash, key, search, state } = useLocation();
  const navigate = useNavigate();

  function rememberImage(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    const anchor = `#${event.currentTarget.id}`;
    if (hash === anchor) return;
    // Mark this entry before Link pushes the archive. Back needs no extra step.
    void navigate({ search, hash: anchor }, { replace: true, state });
  }

  useEffect(() => {
    if (!hash.startsWith("#gallery-image-")) return;
    // Restore the exact archive link after the layout resets focus on route changes.
    const frame = requestAnimationFrame(() => {
      const link = document.getElementById(hash.slice(1));
      link?.focus({ preventScroll: true });
      link?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, key]);
  const latestFilters = useRef(params);
  useLayoutEffect(() => {
    latestFilters.current = params;
  }, [params]);
  const query = params.get("q") ?? "";
  const district = repository
    .listDistricts()
    .find((value) => value === params.get("district"));
  const districtGroups = repository.listDistrictGroups();
  const group = districtGroups.find(({ id }) => id === params.get("town"));
  const kind = kinds.find(({ id }) => id === params.get("kind"))?.id ?? "";
  const images = useMemo(() => repository.listImages(), [repository]);
  const decades = useMemo(
    () =>
      [
        ...new Set(images.flatMap(({ image }) => evidenceDecade(image.time))),
      ].sort((a, b) => a - b),
    [images],
  );
  const decade = decades.find((year) => String(year) === params.get("decade"));
  const matchingPlaces = new Set(
    repository.searchPlaces(query).map(({ id }) => id),
  );
  const term = query.normalize("NFKC").trim().toLocaleLowerCase("zh-CN");
  const shown = images.filter((entry) => {
    const { image, place } = entry;
    return (
      (!district || place.districts?.includes(district)) &&
      (!group ||
        repository.listPlaceGroups(place).some(({ id }) => id === group.id)) &&
      (decade === undefined || evidenceDecade(image.time).includes(decade)) &&
      (!kind ||
        (kind === "photos" ? hasLocalPhoto(entry) : !hasLocalPhoto(entry))) &&
      (matchingPlaces.has(place.id) ||
        image.title.normalize("NFKC").toLocaleLowerCase("zh-CN").includes(term))
    );
  });
  const hasFilters = params.size > 0;
  const firstDecade = decades[0];
  const lastDecade = decades.at(-1);
  const featured = hasFilters ? undefined : shown.find(hasLocalPhoto);

  function applyFilters(next: URLSearchParams) {
    // 导航尚未渲染时，后续筛选也要沿用已经提交的条件。
    latestFilters.current = next;
    setParams(next, { replace: true });
  }

  function changeFilter(
    name: "q" | "district" | "town" | "decade" | "kind",
    value: string,
  ) {
    const next = new URLSearchParams(latestFilters.current);
    if (value) next.set(name, value);
    else next.delete(name);
    applyFilters(next);
  }

  return (
    <div className="container gallery-page">
      <PageMeta
        title={`${city.name}影像馆 · 时光地图`}
        description={`按年代和地点查阅${city.name}的授权照片与馆藏影像。`}
      />
      <section className="gallery-intro" aria-labelledby="gallery-title">
        <div>
          <h1 id="gallery-title">{city.name}影像馆</h1>
          <p>按年代和地点查阅武汉旧影与馆藏出处。</p>
        </div>
        {firstDecade !== undefined && lastDecade !== undefined && (
          <div className="gallery-era">
            <span>已知拍摄年代</span>
            <strong>
              {firstDecade === lastDecade
                ? formatDecade(firstDecade)
                : `${firstDecade}—${formatDecade(lastDecade)}`}
            </strong>
          </div>
        )}
      </section>
      <section className="gallery-directory" aria-label="影像目录">
        <aside
          className="gallery-workbench"
          aria-labelledby="gallery-filter-heading"
        >
          <h2 id="gallery-filter-heading">筛选影像</h2>
          <div className="gallery-kinds" role="group" aria-label="影像类型">
            {kinds.map(({ id, name }) => (
              <button
                type="button"
                key={name}
                aria-pressed={kind === id}
                onClick={() => changeFilter("kind", id)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="gallery-filters directory-filters">
            <label>
              搜索影像
              <span className="gallery-search">
                <Search size={17} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="地点或照片标题"
                  value={query}
                  onChange={(event) => changeFilter("q", event.target.value)}
                />
              </span>
            </label>
            <label>
              拍摄年代
              <select
                value={decade ?? ""}
                onChange={(event) => changeFilter("decade", event.target.value)}
              >
                <option value="">全部年代</option>
                {decades.map((year) => (
                  <option key={year} value={year}>
                    {formatDecade(year)}
                  </option>
                ))}
              </select>
            </label>
            {districtGroups.length > 0 && (
              <label>
                档案分区
                <select
                  value={group?.id ?? ""}
                  onChange={(event) => changeFilter("town", event.target.value)}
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
                  changeFilter("district", event.target.value)
                }
              >
                <option value="">全部区</option>
                {repository.listDistricts().map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </aside>
        <div className="gallery-results">
          <div className="gallery-tools">
            <span className="result-count" role="status">
              {shown.length} 条影像
            </span>
            {hasFilters && (
              <button
                className="text-link"
                type="button"
                onClick={() => applyFilters(new URLSearchParams())}
              >
                清除筛选
              </button>
            )}
          </div>
          {shown.length ? (
            <ul className="gallery-list">
              {shown.map((entry) => {
                const { image, place } = entry;
                const photo = hasLocalPhoto(entry);
                return (
                  <li
                    className="gallery-entry"
                    data-kind={photo ? "photo" : "record"}
                    data-featured={entry === featured || undefined}
                    key={image.id}
                  >
                    {photo ? (
                      <ArchiveImage image={image} />
                    ) : (
                      <div className="gallery-record">
                        <p className="gallery-record-kind">
                          <BookOpen size={15} aria-hidden="true" /> 出处记录
                        </p>
                        <ArchiveReference
                          image={image}
                          source={repository.listSources(image.sourceIds)[0]}
                        />
                      </div>
                    )}
                    <Link
                      id={`gallery-image-${image.id}`}
                      className="text-link gallery-place"
                      onClick={rememberImage}
                      to={`/place/${place.slug}#media-heading`}
                      state={{
                        imageSearch: params.toString(),
                        imageId: image.id,
                      }}
                    >
                      {place.name}档案{" "}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="empty-results">
              <h2>{images.length ? "没有匹配的影像" : "暂无已收录的影像"}</h2>
              {hasFilters && <p>可更换检索词或清除筛选后继续查阅。</p>}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

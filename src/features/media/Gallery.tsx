import { ArrowUpRight, Camera } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { city } from "../../data/content";
import type { PlaceRepository } from "../../data/repository";
import { evidenceDecade, formatDecade } from "../../domain/time";
import { PageMeta } from "../../shared/PageMeta";
import { ArchiveImage, ArchiveReference } from "./ArchiveImage";

const kinds = [
  { id: "", name: "全部" },
  { id: "photos", name: "站内照片" },
  { id: "archives", name: "馆藏与史料" },
] as const;

export default function Gallery({
  repository,
}: {
  repository: PlaceRepository;
}) {
  const [params, setParams] = useSearchParams();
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
  const images = repository.listImages();
  const decades = [
    ...new Set(images.flatMap(({ image }) => evidenceDecade(image.time))),
  ].sort((a, b) => a - b);
  const decade = decades.find((year) => String(year) === params.get("decade"));
  const matchingPlaces = new Set(
    repository.searchPlaces(query).map(({ id }) => id),
  );
  const term = query.normalize("NFKC").trim().toLocaleLowerCase("zh-CN");
  const shown = images.filter(({ image, place }) => {
    const hasPhoto = Boolean(image.reuseAllowed && image.localPath);
    return (
      (!district || place.districts?.includes(district)) &&
      (!group ||
        repository.listPlaceGroups(place).some(({ id }) => id === group.id)) &&
      (decade === undefined || evidenceDecade(image.time).includes(decade)) &&
      (!kind || (kind === "photos" ? hasPhoto : !hasPhoto)) &&
      (matchingPlaces.has(place.id) ||
        image.title.normalize("NFKC").toLocaleLowerCase("zh-CN").includes(term))
    );
  });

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
      <section className="hero gallery-hero" aria-labelledby="gallery-title">
        <p className="section-kicker flex items-center gap-2">
          <Camera size={16} aria-hidden="true" />
          {city.name} · 城市档案
        </p>
        <h1 id="gallery-title">{city.name}影像馆</h1>
        <p>查找街巷与建筑的旧照，沿原始出处回看历史。</p>
      </section>
      <section className="gallery-directory" aria-label="影像目录">
        <div className="gallery-tools">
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
          <span className="result-count" role="status">
            {shown.length} 条影像
          </span>
        </div>
        <div className="gallery-filters directory-filters">
          <label>
            搜索影像
            <input
              type="search"
              placeholder="输入地点或照片标题"
              value={query}
              onChange={(event) => changeFilter("q", event.target.value)}
            />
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
              onChange={(event) => changeFilter("district", event.target.value)}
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
        {shown.length ? (
          <ul className="gallery-list">
            {shown.map(({ image, place }) => (
              <li className="paper-panel gallery-entry" key={image.id}>
                {image.reuseAllowed && image.localPath ? (
                  <ArchiveImage image={image} />
                ) : (
                  <ArchiveReference
                    image={image}
                    source={repository.listSources(image.sourceIds)[0]}
                  />
                )}
                <Link
                  className="text-link gallery-place"
                  to={`/place/${place.slug}#media-heading`}
                  state={{ imageSearch: params.toString() }}
                >
                  {place.name}档案 <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-results">
            <h2>{images.length ? "没有匹配的影像" : "暂无已收录的影像"}</h2>
            {params.size > 0 && (
              <button
                className="text-link"
                type="button"
                onClick={() => applyFilters(new URLSearchParams())}
              >
                清除筛选
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

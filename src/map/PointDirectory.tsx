import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  MapPinned,
  RefreshCw,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router";
import { city } from "../data/content";
import type { Place } from "../domain/schema";

export function searchDestination(name: string) {
  const query = new URLSearchParams({
    keyword: name,
    city: city.name,
    view: "map",
    src: "ChronoMap",
    callnative: "0",
  });
  return `https://uri.amap.com/search?${query}`;
}

function MarkerPreview({
  name,
  url,
  places,
}: {
  name: string;
  url: string;
  places: readonly Place[];
}) {
  // A shared pin is not consent to contact a third party. The parent keys this
  // component by place ID and a filter change invalidates the request too.
  const [request, setRequest] = useState<{
    places: readonly Place[];
    attempt: number;
  }>();
  const active = request?.places === places;
  const toolbar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active)
      toolbar.current
        ?.closest(".point-directory")
        ?.scrollIntoView({ block: "start" });
  }, [active]);
  return (
    <div className="marker-preview">
      <div ref={toolbar} className="preview-toolbar">
        <button
          type="button"
          className="preview-toggle"
          aria-expanded={active}
          aria-controls="map-preview"
          onClick={() =>
            setRequest(active ? undefined : { places, attempt: 0 })
          }
        >
          {active ? "关闭地图预览" : "站内预览高德地图"}
        </button>
        {active ? (
          <button
            type="button"
            onClick={() => setRequest({ places, attempt: request.attempt + 1 })}
          >
            <RefreshCw size={14} aria-hidden="true" />
            重新加载
          </button>
        ) : (
          <span>点击后连接高德</span>
        )}
      </div>
      <div id="map-preview" hidden={!active}>
        {active && (
          <>
            <iframe
              key={request.attempt}
              src={url}
              title={`高德地图 · ${name}`}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="geolocation 'none'; camera 'none'; microphone 'none'"
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              allowFullScreen
            />
            <p>
              按住 Ctrl 或 ⌘
              滚轮缩放。若未显示或位置不符，请核对地址或在高德地图打开。
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function CopyAddress({ address }: { address: string }) {
  const [result, setResult] = useState<"copied" | "manual">();
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setResult("copied");
    } catch {
      setResult("manual");
    }
  }
  return (
    <>
      <button type="button" onClick={copy} aria-live="polite">
        {result === "copied"
          ? "地址已复制"
          : result === "manual"
            ? "请手动复制"
            : "复制地址"}
      </button>
      {result === "manual" && (
        <input
          aria-label="地点地址"
          readOnly
          value={address}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </>
  );
}

export function PointDirectory({
  places,
  selected,
  onSelect,
}: {
  places: readonly Place[];
  selected: Place | undefined;
  onSelect: (id: string | null) => void;
}) {
  const { search } = useLocation();
  // Never use the raw URL, user query or an inferred coordinate as a POI.
  const points = places.filter((place) => place.amapReference);
  const selectedIndex = points.findIndex((place) => place.id === selected?.id);
  const index = Math.max(0, selectedIndex);
  const point = points[index];
  if (!point?.amapReference) {
    const single = places.length === 1 ? places[0] : undefined;
    return (
      <div className="point-directory">
        <p>
          {places.length
            ? "当前筛选没有已核对的高德点位。可按档案名称搜索，结果不代表历史位置。"
            : "当前筛选没有匹配的地点，请调整条件。"}
        </p>
        {single && (
          <a
            className="open-point"
            href={searchDestination(single.name)}
            target="_blank"
            rel="noopener noreferrer"
          >
            在高德搜索同名地点 <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        )}
      </div>
    );
  }
  const url = `https://www.amap.com/ssr/embed/marker?markers=${point.amapReference.poiId}&simple=1&platform=pc&src=ChronoMap`;
  function move(step: number) {
    const next = points[index + step];
    if (next) onSelect(next.id);
  }
  return (
    <div className="point-directory">
      <div className="point-controls">
        <select
          aria-label="选择档案点位"
          value={point.id}
          onChange={(event) => onSelect(event.target.value)}
        >
          {points.map((place) => (
            <option key={place.id} value={place.id}>
              {place.name}
            </option>
          ))}
        </select>
        {points.length > 1 && (
          <div role="group" aria-label="切换档案点位" className="point-stepper">
            <button
              type="button"
              disabled={!index}
              aria-label="上一处点位"
              onClick={() => move(-1)}
            >
              <ChevronLeft aria-hidden="true" size={18} />
            </button>
            <span>
              {index + 1} / {points.length}
            </span>
            <button
              type="button"
              disabled={index + 1 >= points.length}
              aria-label="下一处点位"
              onClick={() => move(1)}
            >
              <ChevronRight aria-hidden="true" size={18} />
            </button>
          </div>
        )}
      </div>
      <p aria-live="polite" aria-atomic="true">
        <span className="sr-only">{point.name}：</span>
        {point.amapReference.accuracy === "exact"
          ? "现代地点"
          : "参考点，非历史范围"}
        {point.address ? ` · ${point.address}` : ""}
      </p>
      <div className="point-actions">
        <a
          className="open-point"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MapPinned aria-hidden="true" size={16} />
          在高德地图打开 <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        {point.address && (
          <CopyAddress key={point.id} address={point.address} />
        )}
        <Link to={`/place/${point.slug}`} state={{ exploreSearch: search }}>
          查看地点档案 <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <MarkerPreview
        key={point.id}
        name={point.name}
        url={url}
        places={places}
      />
    </div>
  );
}

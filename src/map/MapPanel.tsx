import { List, MapPin } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import type { Place } from "../domain/schema";
import { categoryLabels } from "../shared/labels";
import type { MapAdapter, MapMarkerProgress, MapSession } from "./adapter";

type Props = {
  adapter: MapAdapter;
  area: string;
  places: readonly Place[];
  selected: Place | undefined;
  onSelect: (id: string | null) => void;
  onMarkers: (ids: string[]) => void;
};

export function MapPanel({
  adapter,
  area,
  places,
  selected,
  onSelect,
  onMarkers,
}: Props) {
  const { search } = useLocation();
  const canvas = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<MapSession | "failed" | null>(null);
  const [progress, setProgress] = useState<
    (MapMarkerProgress & { places: readonly Place[] }) | null
  >(null);
  const [attempt, setAttempt] = useState(0);
  const selectPlace = useEffectEvent((id: string) => onSelect(id));
  const updateMarkers = useEffectEvent((ids: string[]) => onMarkers(ids));
  const reportMapFailure = useEffectEvent(() => {
    setSession("failed");
    onMarkers([]);
  });
  const mapEnabled = adapter.mode === "map";
  const failed = session === "failed";
  const currentProgress = progress?.places === places ? progress : null;
  const markers = currentProgress?.ids ?? [];
  const loadingPoints = currentProgress?.loading ?? true;
  const shown =
    selected && markers.includes(selected.id) ? selected : undefined;

  useEffect(() => {
    const container = canvas.current;
    if (adapter.mode !== "map" || !container) return;
    const controller = new AbortController();
    const { signal } = controller;
    adapter
      .mount(container, (id) => selectPlace(id), signal)
      .then(
        (map) => {
          if (!signal.aborted) setSession(map);
        },
        () => {
          if (!signal.aborted) setSession("failed");
        },
      );
    return () => controller.abort();
  }, [adapter, attempt]);

  const selectedId = selected?.id ?? null;
  const readSelection = useEffectEvent(() => selectedId);
  useEffect(() => {
    if (!session || session === "failed") return;
    let stale = false;
    session
      .showPlaces(places, readSelection(), (next) => {
        if (stale) return;
        setProgress({ places, ...next });
        updateMarkers(next.ids);
      })
      .catch(() => {
        if (!stale) reportMapFailure();
      });
    return () => {
      stale = true;
    };
  }, [session, places]);

  useEffect(() => {
    if (!session || session === "failed") return;
    let stale = false;
    session.setSelectedPlace(selectedId).catch(() => {
      if (!stale) reportMapFailure();
    });
    return () => {
      stale = true;
    };
  }, [session, selectedId]);

  return (
    <aside className="map-panel" id="explore-map" aria-labelledby="map-title">
      <div className="map-panel-header flex items-center justify-between gap-3">
        <h2 id="map-title" className="flex items-center gap-2">
          <MapPin size={18} aria-hidden="true" /> 地图视图
        </h2>
        <span className="mode-indicator">
          <span aria-hidden="true" />
          {mapEnabled && !failed ? "高德地图" : "列表模式"}
        </span>
      </div>
      {mapEnabled && (
        <div className="map-stage" hidden={failed}>
          <div ref={canvas} className="map-canvas" aria-label="地点地图" />
          {!session && (
            <p className="map-message" role="status">
              地图加载中…
            </p>
          )}
        </div>
      )}
      {(!mapEnabled || failed) && (
        <div className="map-empty">
          <div className="map-icon">
            <List size={25} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="map-empty-title">
            {failed ? "地图暂不可用" : "地图尚未启用"}
          </p>
          <p className="map-empty-copy">
            {failed
              ? "仍可搜索、筛选和查看地点档案。"
              : "地图需配置高德 Key，当前展示地点列表。"}
          </p>
          {failed && (
            <button
              type="button"
              className="map-retry"
              onClick={() => {
                setSession(null);
                setProgress(null);
                onMarkers([]);
                setAttempt((previous) => previous + 1);
              }}
            >
              重新加载地图
            </button>
          )}
        </div>
      )}
      {mapEnabled && !failed && session && (
        <div className="map-actions">
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              session.resetView();
            }}
          >
            回到全部点位
          </button>
          <span role="status">
            已定位 {markers.length} / {places.length} 处
            {loadingPoints && places.length > 0 ? " · 正在定位…" : ""}
          </span>
        </div>
      )}
      {mapEnabled && !failed && session && (
        <div className="map-selection" aria-live="polite">
          {shown ? (
            <>
              <div className="map-place-summary">
                <span>{categoryLabels[shown.category]}</span>
                <h3>{shown.name}</h3>
                <p>{shown.summary}</p>
                {shown.address && <p>{shown.address}</p>}
                <p>
                  {shown.location?.accuracy === "exact" ||
                  (!shown.location && shown.amapReference?.accuracy === "exact")
                    ? "已核验地点"
                    : "参考点 · 不代表历史边界"}
                </p>
              </div>
              <Link
                to={`/place/${shown.slug}`}
                state={{ exploreSearch: search }}
              >
                查看档案 · {shown.name}
              </Link>
              <button type="button" onClick={() => onSelect(null)}>
                查看全部点位
              </button>
            </>
          ) : (
            <p>
              {places.length === 0
                ? "当前筛选无地点。"
                : loadingPoints && markers.length === 0
                  ? "正在定位地点…"
                  : markers.length === 0
                    ? "该组地点暂时无法定位，仍可浏览档案。"
                    : `${markers.length} 处可定位地点 · 选择点位查看档案`}
            </p>
          )}
        </div>
      )}
      <div className="map-panel-footer flex justify-between gap-3">
        <span>当前范围</span>
        <strong>{area}</strong>
      </div>
    </aside>
  );
}

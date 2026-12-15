import {
  ArrowDown,
  ArrowUpRight,
  Focus,
  Layers,
  List,
  LocateFixed,
  MapPin,
  Radar,
  ScanLine,
} from "lucide-react";
import {
  type Ref,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useLocation } from "react-router";
import type { Place } from "../domain/schema";
import { categoryLabels } from "../shared/labels";
import type {
  MapAdapter,
  MapMarkerProgress,
  MapScope,
  MapSession,
} from "./adapter";

type Props = {
  selectionRef: Ref<MapSession["rememberSelectionCamera"]>;
  adapter: MapAdapter;
  area: string;
  places: readonly Place[];
  selected: Place | undefined;
  scope: MapScope | undefined;
  onScope: (scope?: MapScope) => void;
  onScopeIds: (scope: MapScope, ids: string[] | null) => void;
  onReset: () => void;
  onSelect: (id: string | null) => void;
  onMarkers: (ids: string[] | null) => void;
};

export function MapPanel({
  selectionRef,
  adapter,
  area,
  places,
  selected,
  scope,
  onScope,
  onScopeIds,
  onReset,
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
  const [expanded, setExpanded] = useState<{
    places: readonly Place[];
    limit: number;
  }>();
  const deferred = useMemo(
    () => places.filter((place) => place.amapReference?.onDemand),
    [places],
  );
  const limit =
    places.length <= 8
      ? deferred.length
      : expanded?.places === places
        ? expanded.limit
        : 0;
  const selectedDeferred = selected?.amapReference?.onDemand
    ? selected.id
    : undefined;
  const mapPlaces = useMemo(() => {
    const including = new Set(deferred.slice(0, limit).map(({ id }) => id));
    if (selectedDeferred) including.add(selectedDeferred);
    return places.filter(
      (place) => !place.amapReference?.onDemand || including.has(place.id),
    );
  }, [deferred, limit, places, selectedDeferred]);
  const [trafficEnabled, setTrafficEnabled] = useState(false);
  const [trafficFailed, setTrafficFailed] = useState(false);
  const [locationStatus, setLocationStatus] = useState<
    "idle" | "locating" | "found" | "unavailable"
  >("idle");
  const selectPlace = useEffectEvent((id: string) => {
    if (session && session !== "failed") session.rememberSelectionCamera(id);
    onSelect(id);
  });
  const updateMarkers = useEffectEvent((ids: string[]) => onMarkers(ids));
  const reportScope = useEffectEvent((scope: MapScope, ids: string[] | null) =>
    onScopeIds(scope, ids),
  );
  const reportMapFailure = useEffectEvent(() => {
    setSession("failed");
    onMarkers(null);
  });
  const mapEnabled = adapter.mode === "map";
  const failed = session === "failed";
  const currentProgress = progress?.places === mapPlaces ? progress : null;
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
          if (!signal.aborted) reportMapFailure();
        },
      );
    return () => controller.abort();
  }, [adapter, attempt]);

  useEffect(() => {
    if (!scope || !session || session === "failed" || !session.watchScope)
      return;
    const unwatch = session.watchScope(scope, (ids) => reportScope(scope, ids));
    return () => {
      unwatch();
      reportScope(scope, null);
    };
  }, [scope, session]);

  useImperativeHandle(
    selectionRef,
    () => (id) => {
      if (session && session !== "failed") session.rememberSelectionCamera(id);
    },
    [session],
  );

  const selectedId = selected?.id ?? null;
  const readSelection = useEffectEvent(() => selectedId);
  useEffect(() => {
    if (!session || session === "failed") return;
    let stale = false;
    session
      .showPlaces(mapPlaces, readSelection(), (next) => {
        if (stale) return;
        setProgress({ places: mapPlaces, ...next });
        updateMarkers(next.ids);
      })
      .catch(() => {
        if (!stale) reportMapFailure();
      });
    return () => {
      stale = true;
    };
  }, [session, mapPlaces]);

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
    <aside
      className="map-panel"
      id="explore-map"
      aria-labelledby="map-title"
      tabIndex={-1}
    >
      <div className="map-panel-header flex items-center justify-between gap-3">
        <div className="map-panel-heading">
          <MapPin size={19} strokeWidth={1.65} aria-hidden="true" />
          <div>
            <h2 id="map-title">档案地图</h2>
            <span>{area}</span>
          </div>
        </div>
        <div className="map-panel-meta">
          <span className="mode-indicator">
            <span
              data-active={(mapEnabled && !failed) || undefined}
              aria-hidden="true"
            />
            {mapEnabled && !failed ? "高德地图" : "列表模式"}
          </span>
          {mapEnabled && !failed && (
            <a className="map-directory-jump" href="#explore-directory">
              地点目录 <ArrowDown size={14} aria-hidden="true" />
            </a>
          )}
        </div>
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
              : "当前以列表模式展示，仍可搜索地点、浏览档案和影像。"}
          </p>
          {failed && (
            <button
              type="button"
              className="map-retry"
              onClick={() => {
                setSession(null);
                setProgress(null);
                setTrafficEnabled(false);
                setTrafficFailed(false);
                setLocationStatus("idle");
                onMarkers(null);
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
          <div className="map-action-buttons">
            <button
              type="button"
              onClick={() => {
                onReset();
                session.resetView();
                if (locationStatus !== "locating") setLocationStatus("idle");
              }}
            >
              <Focus size={15} aria-hidden="true" /> 回到全部点位
            </button>
            {session.watchScope && (
              <>
                <button
                  type="button"
                  aria-pressed={scope === "viewport"}
                  onClick={() =>
                    onScope(scope === "viewport" ? undefined : "viewport")
                  }
                >
                  <ScanLine size={15} aria-hidden="true" /> 当前视野
                </button>
                <button
                  type="button"
                  aria-pressed={scope === "nearby"}
                  onClick={() =>
                    onScope(scope === "nearby" ? undefined : "nearby")
                  }
                >
                  <Radar size={15} aria-hidden="true" /> 附近档案
                </button>
              </>
            )}
            {limit < deferred.length && (
              <button
                type="button"
                onClick={() => setExpanded({ places, limit: limit + 8 })}
              >
                定位更多地点
              </button>
            )}
            {session.setTraffic && (
              <button
                type="button"
                aria-pressed={trafficEnabled}
                onClick={() => {
                  try {
                    session.setTraffic?.(!trafficEnabled);
                    setTrafficEnabled(!trafficEnabled);
                    setTrafficFailed(false);
                  } catch {
                    setTrafficFailed(true);
                  }
                }}
              >
                <Layers size={15} aria-hidden="true" /> 实时路况
              </button>
            )}
            {session.locate && (
              <button
                type="button"
                disabled={locationStatus === "locating"}
                onClick={async () => {
                  setLocationStatus("locating");
                  try {
                    const result = await session.locate?.();
                    setLocationStatus(
                      result === "canceled" ? "idle" : (result ?? "idle"),
                    );
                  } catch {
                    setLocationStatus("unavailable");
                  }
                }}
              >
                <LocateFixed size={16} aria-hidden="true" /> 定位到我
              </button>
            )}
          </div>
          <span role="status">
            已定位 {markers.length} / {places.length} 处
            {loadingPoints && places.length > 0 ? " · 正在定位…" : ""}
          </span>
          {scope === "nearby" && <p>按地图中心 2 公里内的已定位档案筛选。</p>}
          {trafficFailed && <p role="status">实时路况暂不可用。</p>}
          {locationStatus !== "idle" && (
            <p role="status">
              {locationStatus === "locating"
                ? "正在获取你的位置…"
                : locationStatus === "found"
                  ? "定位成功"
                  : "定位失败，仍可浏览档案。"}
            </p>
          )}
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
                    : "参考点 · 表示地点的大致位置"}
                </p>
              </div>
              <Link
                to={`/place/${shown.slug}`}
                state={{ exploreSearch: search }}
              >
                查看档案 · {shown.name}{" "}
                <ArrowUpRight size={14} aria-hidden="true" />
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
                    : "点选地图标记，打开地点档案。"}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}

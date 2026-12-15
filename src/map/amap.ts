import type {
  MapPlace,
  MapScope,
  MapSession,
  VisitMode,
  VisitRoute,
} from "./adapter";

type Coordinate = [number, number];
type AmapPoi = {
  id?: string;
  location?: { lng: number; lat: number };
};
type AmapMarker = {
  setzIndex: (value: number) => void;
  hide: () => void;
  show: () => void;
};
type AmapTraffic = object;
type VisibleMarker = {
  marker: AmapMarker;
  button: HTMLButtonElement;
  point: Coordinate;
};
type AmapControl = object;
type RouteLeg = { instruction?: string };
type RoutePlan = {
  distance?: number;
  time?: number;
  steps?: RouteLeg[];
  segments?: RouteLeg[];
};
type RoutePlugin = new (options: { city?: string }) => {
  search: (
    from: Coordinate,
    to: Coordinate,
    callback: (
      status: string,
      result: { routes?: RoutePlan[]; plans?: RoutePlan[] } | string | null,
    ) => void,
  ) => void;
};
type AmapMap = {
  addControl: (control: AmapControl) => void;
  getZoom: () => number;
  getCenter: () => NonNullable<AmapPoi["location"]>;
  lngLatToContainer?: (point: NonNullable<AmapPoi["location"]>) => {
    x: number;
    y: number;
  };
  getBounds: () => {
    getSouthWest: () => NonNullable<AmapPoi["location"]>;
    getNorthEast: () => NonNullable<AmapPoi["location"]>;
  };
  add: (overlays: (AmapMarker | AmapTraffic)[]) => void;
  remove: (overlays: (AmapMarker | AmapTraffic)[]) => void;
  setFitView: (
    markers: AmapMarker[],
    immediately: boolean,
    padding: number[],
    maxZoom: number,
  ) => void;
  setZoomAndCenter: (
    zoom: number,
    center: Coordinate,
    immediately: boolean,
  ) => void;
  on: (name: string, callback: () => void) => void;
  off: (name: string, callback: () => void) => void;
  destroy: () => void;
};
type AmapSdk = {
  LngLat?: new (lng: number, lat: number) => NonNullable<AmapPoi["location"]>;
  Map: new (
    container: HTMLElement,
    options: {
      viewMode: "2D";
      center?: Coordinate;
      zoom: number;
      scrollWheel: boolean;
      doubleClickZoom: boolean;
      touchZoom: boolean;
    },
  ) => AmapMap;
  ToolBar?: new (options: { position: string }) => AmapControl;
  Scale?: new (options: { position: string }) => AmapControl;
  MapType?: new (options: {
    defaultType: number;
    showRoad: boolean;
    showTraffic: boolean;
  }) => AmapControl;
  TileLayer?: {
    Traffic?: new (options: { autoRefresh: boolean }) => AmapTraffic;
  };
  plugin?: (name: string, ready: () => void) => void;
  Walking?: RoutePlugin;
  Transfer?: RoutePlugin;
  Geolocation?: new (options: {
    timeout: number;
    convert: boolean;
    GeoLocationFirst: boolean;
    noIpLocate: number;
    getCityWhenFail: boolean;
    needAddress: boolean;
    showButton: boolean;
    showMarker: boolean;
    showCircle: boolean;
    panToLocation: boolean;
    zoomToAccuracy: boolean;
  }) => {
    getCurrentPosition: (
      callback: (
        status: string,
        result?: { position?: AmapPoi["location"] },
      ) => void,
    ) => void;
  };
  Marker: new (options: {
    position: Coordinate;
    content: HTMLElement;
    anchor: "bottom-center" | "center";
    title: string;
  }) => AmapMarker;
  PlaceSearch: new () => {
    getDetails: (
      id: string,
      callback: (
        status: string,
        result: { poiList?: { pois?: AmapPoi[] } } | string | null,
      ) => void,
    ) => void;
  };
};

declare global {
  interface Window {
    AMap?: AmapSdk;
    _AMapSecurityConfig?: { serviceHost: string };
    chronomapAmapReady?: () => void;
  }
}

type Config = {
  webKey: string;
  security: { serviceHost: string };
  initialCenter?: Coordinate;
};
const waitMs = 10_000;
const poiIntervalMs = 450;
const poiRateLimitCode = "CUQPS_HAS_EXCEEDED_THE_LIMIT";
const poiRetryDelaysMs = [0, 1_000, 2_000];
let sdkRequest: Promise<AmapSdk> | undefined;

function loadAmap(config: Config): Promise<AmapSdk> {
  if (sdkRequest) return sdkRequest;

  sdkRequest = new Promise<AmapSdk>((resolve, reject) => {
    window._AMapSecurityConfig = config.security;
    const script = document.createElement("script");
    const url = new URL("https://webapi.amap.com/maps");
    url.search = new URLSearchParams({
      v: "2.0",
      key: config.webKey,
      callback: "chronomapAmapReady",
      plugin: "AMap.PlaceSearch,AMap.ToolBar,AMap.Scale,AMap.MapType",
    }).toString();

    function finish(sdk?: AmapSdk) {
      clearTimeout(timer);
      script.onerror = null;
      delete window.chronomapAmapReady;
      if (sdk?.Map && sdk.Marker && sdk.PlaceSearch) {
        resolve(sdk);
      } else {
        script.remove();
        reject(new Error("地图脚本加载失败"));
      }
    }

    const timer = window.setTimeout(() => finish(), waitMs);
    window.chronomapAmapReady = () => finish(window.AMap);
    script.onerror = () => finish();
    script.async = true;
    script.src = url.href;
    document.head.append(script);
  }).catch((error: unknown) => {
    sdkRequest = undefined;
    throw error;
  });

  return sdkRequest;
}

function waitForMap(map: AmapMap, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    function finish(error?: Error) {
      window.clearTimeout(timer);
      map.off("complete", complete);
      map.off("error", failed);
      signal.removeEventListener("abort", aborted);
      if (error) reject(error);
      else resolve();
    }
    const complete = () => finish();
    const failed = () => finish(new Error("地图初始化失败"));
    const aborted = () => finish(new DOMException("地图已关闭", "AbortError"));
    const timer = window.setTimeout(failed, waitMs);
    map.on("complete", complete);
    map.on("error", failed);
    signal.addEventListener("abort", aborted, { once: true });
  });
}

function coordinates(value: AmapPoi["location"]): Coordinate | undefined {
  if (
    !value ||
    !Number.isFinite(value.lng) ||
    !Number.isFinite(value.lat) ||
    Math.abs(value.lng) > 180 ||
    Math.abs(value.lat) > 90
  )
    return undefined;
  return [value.lng, value.lat];
}

function getCurrentPosition(sdk: AmapSdk, signal: AbortSignal) {
  return new Promise<Coordinate | undefined>((resolve) => {
    if (signal.aborted) {
      resolve(undefined);
      return;
    }
    let settled = false;
    function finish(point?: Coordinate) {
      settled = true;
      window.clearTimeout(timer);
      signal.removeEventListener("abort", canceled);
      resolve(point);
    }
    const canceled = () => finish();
    const timer = window.setTimeout(canceled, 15_000);
    signal.addEventListener("abort", canceled, { once: true });

    function locate() {
      if (settled) return;
      try {
        if (!sdk.Geolocation) return finish();
        const geolocation = new sdk.Geolocation({
          timeout: waitMs,
          convert: true,
          GeoLocationFirst: true,
          noIpLocate: 3,
          getCityWhenFail: false,
          needAddress: false,
          showButton: false,
          showMarker: false,
          showCircle: false,
          panToLocation: false,
          zoomToAccuracy: false,
        });
        geolocation.getCurrentPosition((status, result) => {
          if (!settled)
            finish(
              status === "complete" ? coordinates(result?.position) : undefined,
            );
        });
      } catch {
        finish();
      }
    }

    try {
      if (sdk.Geolocation) locate();
      else if (sdk.plugin) sdk.plugin("AMap.Geolocation", locate);
      else finish();
    } catch {
      finish();
    }
  });
}

function waitForPoi(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    function finish() {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    }
    const timer = window.setTimeout(finish, ms);
    signal.addEventListener("abort", finish, { once: true });
  });
}

async function getPoi(
  search: InstanceType<AmapSdk["PlaceSearch"]>,
  id: string,
  signal: AbortSignal,
): Promise<Coordinate | typeof poiRateLimitCode | undefined> {
  if (signal.aborted) return;
  return new Promise((resolve) => {
    function finish(value?: Coordinate | typeof poiRateLimitCode) {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", canceled);
      resolve(value);
    }

    const canceled = () => finish();
    const timer = window.setTimeout(canceled, waitMs);
    signal.addEventListener("abort", canceled, { once: true });
    try {
      search.getDetails(id, (status, result) => {
        if (status === "error" && result === poiRateLimitCode) {
          finish(poiRateLimitCode);
          return;
        }
        const match =
          status === "complete" &&
          typeof result === "object" &&
          result?.poiList?.pois?.find((entry) => entry.id === id);
        finish(coordinates(match ? match.location : undefined));
      });
    } catch {
      finish();
    }
  });
}

function findVisitPlan(
  sdk: AmapSdk,
  from: Coordinate,
  to: Coordinate,
  mode: VisitMode,
  signal: AbortSignal,
) {
  return new Promise<RoutePlan | undefined>((resolve) => {
    if (signal.aborted) return resolve(undefined);
    let settled = false;
    const cancel = () => finish();
    const timer = window.setTimeout(cancel, waitMs);
    function finish(plan?: RoutePlan) {
      settled = true;
      window.clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      resolve(plan);
    }
    signal.addEventListener("abort", cancel, { once: true });
    const plugin = mode === "walk" ? "Walking" : "Transfer";
    const search = () => {
      if (settled) return;
      try {
        const Service = sdk[plugin];
        if (!Service) return finish();
        new Service(mode === "bus" ? { city: "武汉市" } : {}).search(
          from,
          to,
          (status, result) => {
            if (status !== "complete" || !result || typeof result !== "object")
              return finish();
            finish(mode === "walk" ? result.routes?.[0] : result.plans?.[0]);
          },
        );
      } catch {
        finish();
      }
    };
    try {
      if (sdk[plugin]) search();
      else if (sdk.plugin) sdk.plugin(`AMap.${plugin}`, search);
      else finish();
    } catch {
      finish();
    }
  });
}

export async function requestAmapVisit(
  config: Config,
  from: MapPlace,
  to: MapPlace,
  mode: VisitMode,
  signal: AbortSignal,
): Promise<VisitRoute | null> {
  const sdk = await loadAmap(config);
  if (signal.aborted) return null;
  const pois = new sdk.PlaceSearch();
  async function point(place: MapPlace) {
    if (place.location?.accuracy === "exact")
      return coordinates(place.location);
    if (place.amapReference?.accuracy !== "exact") return;
    const result = await getPoi(pois, place.amapReference.poiId, signal);
    if (result !== poiRateLimitCode) return result;
  }
  const start = await point(from);
  if (!start) return null;
  await waitForPoi(poiIntervalMs, signal);
  const end = await point(to);
  if (!end || signal.aborted) return null;
  const url = new URL("https://uri.amap.com/navigation");
  url.search = new URLSearchParams({
    from: [...start, from.name].join(","),
    to: [...end, to.name].join(","),
    mode,
    src: "ChronoMap",
    callnative: "1",
  }).toString();
  const route = await findVisitPlan(sdk, start, end, mode, signal);
  if (signal.aborted) return null;
  const legs = mode === "walk" ? route?.steps : route?.segments;
  return {
    href: url.href,
    steps: Array.isArray(legs)
      ? legs.flatMap(({ instruction }) =>
          typeof instruction === "string" && instruction.trim()
            ? [instruction]
            : [],
        )
      : [],
    ...(typeof route?.distance === "number" &&
    Number.isFinite(route.distance) &&
    route.distance >= 0
      ? { distance: route.distance }
      : {}),
    ...(typeof route?.time === "number" &&
    Number.isFinite(route.time) &&
    route.time >= 0
      ? { seconds: route.time }
      : {}),
  };
}

export async function mountAmap(
  config: Config,
  container: HTMLElement,
  select: (placeId: string) => void,
  signal: AbortSignal,
): Promise<MapSession> {
  const sdk = await loadAmap(config);
  signal.throwIfAborted();
  const search = new sdk.PlaceSearch();
  const map = new sdk.Map(container, {
    viewMode: "2D",
    ...(config.initialCenter ? { center: config.initialCenter } : {}),
    zoom: config.initialCenter ? 15 : 12,
    scrollWheel: true,
    doubleClickZoom: true,
    touchZoom: true,
  });

  try {
    await waitForMap(map, signal);
    signal.throwIfAborted();
  } catch (error) {
    map.destroy();
    throw error;
  }

  // Optional controls must not prevent archive browsing if a plugin fails.
  for (const createControl of [
    () => sdk.ToolBar && new sdk.ToolBar({ position: "RB" }),
    () => sdk.Scale && new sdk.Scale({ position: "LB" }),
    () =>
      sdk.MapType &&
      new sdk.MapType({
        defaultType: 0,
        showRoad: true,
        showTraffic: false,
      }),
  ]) {
    try {
      const control = createControl();
      if (control) map.addControl(control);
    } catch {
      // The map remains usable without the optional control.
    }
  }

  const recordZoom = () => {
    container.dataset.zoom = String(map.getZoom());
  };
  let cameraRevision = 0;
  const recordCameraChange = () => {
    cameraRevision++;
  };
  map.on("zoomend", recordZoom);
  map.on("zoomstart", recordCameraChange);
  map.on("movestart", recordCameraChange);
  recordZoom();

  const requests = new Map<string, Promise<Coordinate | undefined>>();
  const markers = new Map<string, VisibleMarker>();
  const scopeListeners = new Set<() => void>();
  let clusterMarkers: AmapMarker[] = [];
  const groupedMarkers = new Set<AmapMarker>();
  let nextPoiStart = Promise.resolve();
  let revision = 0;
  let requestedSelection: string | null = null;
  let selectionCamera = cameraRevision;
  let pendingCamera: { id: string; revision: number } | undefined;
  let selected: string | null = null;
  let userMarker: AmapMarker | undefined;
  let traffic: AmapTraffic | undefined;
  const Traffic = sdk.TileLayer?.Traffic;
  signal.addEventListener(
    "abort",
    () => {
      map.off("zoomend", recordZoom);
      map.off("zoomstart", recordCameraChange);
      map.off("movestart", recordCameraChange);
      map.off("zoomend", clusterPins);
      map.off("moveend", clusterPins);
      delete container.dataset.zoom;
      map.destroy();
      markers.clear();
      scopeListeners.clear();
      requests.clear();
    },
    { once: true },
  );

  async function lookupPoi(id: string): Promise<Coordinate | undefined> {
    for (const delay of poiRetryDelaysMs) {
      if (delay) await waitForPoi(delay, signal);
      const start = nextPoiStart;
      // Keep enough space between starts even when several places resolve together.
      nextPoiStart = start.then(() => waitForPoi(poiIntervalMs, signal));
      await start;
      const point = await getPoi(search, id, signal);
      if (point !== poiRateLimitCode) return point;
    }
  }

  function resolvePlace(place: MapPlace): Promise<Coordinate | undefined> {
    if (place.location && place.location.accuracy !== "unknown") {
      return Promise.resolve(coordinates(place.location));
    }
    if (!place.amapReference) return Promise.resolve(undefined);
    const { poiId } = place.amapReference;
    const existing = requests.get(poiId);
    if (existing) return existing;
    const pending = lookupPoi(poiId).then((point) => {
      if (!point) requests.delete(poiId);
      return point;
    });
    requests.set(poiId, pending);
    return pending;
  }

  function fitVisible() {
    const all = [...markers.values()];
    if (all.length === 1 && all[0]) {
      map.setZoomAndCenter(16, all[0].point, true);
    } else if (all.length > 1) {
      map.setFitView(
        all.map(({ marker }) => marker),
        true,
        [52, 72, 32, 72],
        16,
      );
    } else if (config.initialCenter) {
      map.setZoomAndCenter(12, config.initialCenter, true);
    }
  }

  function clusterPins() {
    if (signal.aborted) return;
    if (clusterMarkers.length) map.remove(clusterMarkers);
    clusterMarkers = [];
    const cells = new Map<string, VisibleMarker[]>();
    const nextGrouped = new Set<AmapMarker>();
    const { LngLat } = sdk;
    if (
      markers.size > 14 &&
      map.getZoom() < 14 &&
      map.lngLatToContainer &&
      LngLat
    ) {
      for (const [id, entry] of markers) {
        if (id === selected || entry.button === document.activeElement)
          continue;
        const { x, y } = map.lngLatToContainer(new LngLat(...entry.point));
        const cell = `${Math.floor(x / 94)},${Math.floor(y / 56)}`;
        const list = cells.get(cell);
        if (list) list.push(entry);
        else cells.set(cell, [entry]);
      }
    }
    for (const group of cells.values()) {
      if (group.length < 2) continue;
      const first = group[0];
      if (!first) continue;
      const button = document.createElement("button");
      const label = `放大查看 ${group.length} 个地点`;
      button.type = "button";
      button.className = "map-pin map-cluster";
      button.textContent = String(group.length);
      button.setAttribute("aria-label", label);
      button.onclick = () => {
        recordCameraChange();
        map.setZoomAndCenter(15, first.point, true);
      };
      clusterMarkers.push(
        new sdk.Marker({
          position: first.point,
          content: button,
          anchor: "center",
          title: label,
        }),
      );
      for (const { marker } of group) nextGrouped.add(marker);
    }
    for (const { marker } of markers.values()) {
      if (nextGrouped.has(marker) === groupedMarkers.has(marker)) continue;
      if (nextGrouped.has(marker)) marker.hide();
      else marker.show();
    }
    groupedMarkers.clear();
    nextGrouped.forEach((marker) => groupedMarkers.add(marker));
    if (clusterMarkers.length) map.add(clusterMarkers);
  }

  map.on("zoomend", clusterPins);
  map.on("moveend", clusterPins);

  function markSelected(entry: VisibleMarker, active: boolean) {
    entry.button.setAttribute("aria-pressed", String(active));
    entry.marker.setzIndex(active ? 130 : 120);
  }

  function syncSelection(id = requestedSelection) {
    if (id !== requestedSelection) {
      requestedSelection = id;
      selectionCamera =
        pendingCamera?.id === id ? pendingCamera.revision : cameraRevision;
      pendingCamera = undefined;
    }
    const active = requestedSelection
      ? markers.get(requestedSelection)
      : undefined;
    const next = active ? requestedSelection : null;
    if (next === selected) return;
    const previous = selected ? markers.get(selected) : undefined;
    if (previous) markSelected(previous, false);
    selected = next;
    if (active) {
      markSelected(active, true);
      // A late POI response may mark the pin, but must not undo a newer pan or zoom.
      if (selectionCamera === cameraRevision) {
        recordCameraChange();
        map.setZoomAndCenter(17, active.point, true);
      }
      clusterPins();
    }
  }

  function addMarker(place: MapPlace, point: Coordinate) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "map-pin";
    const accuracy =
      place.location && place.location.accuracy !== "unknown"
        ? place.location.accuracy
        : place.amapReference?.accuracy;
    const label = place.name + (accuracy === "approximate" ? "（参考点）" : "");
    button.textContent = label;
    button.onclick = () => select(place.id);
    const marker = new sdk.Marker({
      position: point,
      content: button,
      anchor: "bottom-center",
      title: label,
    });
    const entry = { marker, button, point };
    markSelected(entry, false);
    markers.set(place.id, entry);
    map.add([marker]);
    if (place.id === requestedSelection) syncSelection();
  }

  function readScope(scope: MapScope) {
    const entries = [...markers];
    if (scope === "viewport") {
      const bounds = map.getBounds();
      const west = bounds.getSouthWest();
      const east = bounds.getNorthEast();
      return entries.flatMap(
        ([
          id,
          {
            point: [lng, lat],
          },
        ]) =>
          lng >= west.lng &&
          lng <= east.lng &&
          lat >= west.lat &&
          lat <= east.lat
            ? [id]
            : [],
      );
    }
    const center = map.getCenter();
    // Wuhan-scale distances on the GCJ-02 basemap, in kilometers.
    const longitudeScale = 111.32 * Math.cos((center.lat * Math.PI) / 180);
    return entries
      .map(
        ([
          id,
          {
            point: [lng, lat],
          },
        ]) => ({
          id,
          distance: Math.hypot(
            (lng - center.lng) * longitudeScale,
            (lat - center.lat) * 111.32,
          ),
        }),
      )
      .filter(({ distance }) => distance <= 2)
      .sort((left, right) => left.distance - right.distance)
      .map(({ id }) => id);
  }

  return {
    rememberSelectionCamera(id) {
      // The URL can update before React commits the selected place. User
      // gestures in that gap must win, just like gestures during POI lookup.
      if (signal.aborted) return;
      if (id !== requestedSelection) {
        pendingCamera = { id, revision: cameraRevision };
        return;
      }
      // Repeating the same explicit request does not cause a selection effect.
      pendingCamera = undefined;
      selectionCamera = cameraRevision;
      const active = markers.get(id);
      if (active) {
        recordCameraChange();
        map.setZoomAndCenter(17, active.point, true);
      }
    },
    watchScope(scope, onChange) {
      let previous: string[] | undefined;
      function update() {
        if (signal.aborted) return;
        const ids = readScope(scope);
        if (
          previous?.length === ids.length &&
          previous.every((id, index) => id === ids[index])
        )
          return;
        previous = ids;
        onChange(ids);
      }
      scopeListeners.add(update);
      map.on("moveend", update);
      map.on("zoomend", update);
      update();
      return () => {
        scopeListeners.delete(update);
        if (signal.aborted) return;
        map.off("moveend", update);
        map.off("zoomend", update);
      };
    },
    ...(Traffic && {
      setTraffic(enabled: boolean) {
        if (signal.aborted) return;
        if (enabled && !traffic) {
          const layer = new Traffic({ autoRefresh: true });
          map.add([layer]);
          traffic = layer;
        } else if (!enabled && traffic) {
          map.remove([traffic]);
          traffic = undefined;
        }
      },
    }),
    ...((sdk.Geolocation || sdk.plugin) && {
      async locate() {
        recordCameraChange();
        const camera = cameraRevision;
        const point = await getCurrentPosition(sdk, signal);
        if (signal.aborted || camera !== cameraRevision) return "canceled";
        if (!point) return "unavailable";
        const marker = document.createElement("span");
        marker.className = "map-user-position";
        marker.setAttribute("role", "img");
        marker.setAttribute("aria-label", "我的位置");
        const next = new sdk.Marker({
          position: point,
          content: marker,
          anchor: "center",
          title: "我的位置",
        });
        if (userMarker) map.remove([userMarker]);
        map.add([next]);
        userMarker = next;
        map.setZoomAndCenter(16, point, true);
        return "found";
      },
    }),
    resetView() {
      if (signal.aborted) return;
      if (userMarker) {
        map.remove([userMarker]);
        userMarker = undefined;
      }
      syncSelection(null);
      recordCameraChange();
      fitVisible();
    },
    async setSelectedPlace(id) {
      if (signal.aborted || id === requestedSelection) return;
      const hadSelection = selected !== null;
      syncSelection(id);
      if (id === null && hadSelection) {
        recordCameraChange();
        fitVisible();
      }
    },
    async showPlaces(places, selectedId, onProgress) {
      if (signal.aborted) return;
      const current = ++revision;
      const startingCamera = cameraRevision;
      const hadSelection = selected !== null;
      const visible = new Set(places.map(({ id }) => id));
      let changed = false;
      const report = (loading: boolean) => {
        clusterPins();
        onProgress({ ids: [...markers.keys()], loading });
        scopeListeners.forEach((update) => update());
      };

      try {
        for (const [id, { marker }] of markers) {
          if (visible.has(id)) continue;
          map.remove([marker]);
          markers.delete(id);
          changed = true;
        }

        syncSelection(selectedId);
        report(true);

        await Promise.all(
          places.map(async (place) => {
            if (markers.has(place.id)) return;
            const point = await resolvePlace(place);
            if (!point || signal.aborted || current !== revision) return;
            addMarker(place, point);
            changed = true;
            report(true);
          }),
        );
        if (signal.aborted || current !== revision) return;

        if (
          !selected &&
          (changed || hadSelection) &&
          cameraRevision === startingCamera
        ) {
          fitVisible();
        }
        report(false);
      } catch (error) {
        if (current === revision) revision++;
        throw error;
      }
    },
  };
}

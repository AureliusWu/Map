import type { MapPlace, MapSession } from "./adapter";

type Coordinate = [number, number];
type AmapPoi = {
  id?: string;
  location?: { lng: number; lat: number };
};
type AmapMarker = { setzIndex: (value: number) => void };
type VisibleMarker = {
  marker: AmapMarker;
  button: HTMLButtonElement;
  point: Coordinate;
};
type AmapControl = object;
type AmapMap = {
  addControl: (control: AmapControl) => void;
  getZoom: () => number;
  add: (markers: AmapMarker[]) => void;
  remove: (markers: AmapMarker[]) => void;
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
  Marker: new (options: {
    position: Coordinate;
    content: HTMLElement;
    anchor: "bottom-center";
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
    _AMapSecurityConfig?: { serviceHost: string } | { securityJsCode: string };
    chronomapAmapReady?: () => void;
  }
}

type Config = {
  webKey: string;
  security: { serviceHost: string } | { securityJsCode: string };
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
  let nextPoiStart = Promise.resolve();
  let revision = 0;
  let requestedSelection: string | null = null;
  let selected: string | null = null;
  signal.addEventListener(
    "abort",
    () => {
      map.off("zoomend", recordZoom);
      map.off("zoomstart", recordCameraChange);
      map.off("movestart", recordCameraChange);
      delete container.dataset.zoom;
      map.destroy();
      markers.clear();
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

  function markSelected(entry: VisibleMarker, active: boolean) {
    entry.button.setAttribute("aria-pressed", String(active));
    entry.marker.setzIndex(active ? 130 : 120);
  }

  function syncSelection() {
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
      recordCameraChange();
      map.setZoomAndCenter(17, active.point, true);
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

  return {
    resetView() {
      if (signal.aborted) return;
      requestedSelection = null;
      syncSelection();
      recordCameraChange();
      fitVisible();
    },
    async setSelectedPlace(id) {
      if (signal.aborted || id === requestedSelection) return;
      const hadSelection = selected !== null;
      requestedSelection = id;
      syncSelection();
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
      const report = (loading: boolean) =>
        onProgress({ ids: [...markers.keys()], loading });

      try {
        for (const [id, { marker }] of markers) {
          if (visible.has(id)) continue;
          map.remove([marker]);
          markers.delete(id);
          changed = true;
        }

        requestedSelection = selectedId;
        syncSelection();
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

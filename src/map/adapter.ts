import { mapProxy } from "./serviceHost";
import { city } from "../data/content";
import type { Place } from "../domain/schema";
import { mountAmap, requestAmapVisit } from "./amap";

export type MapPlace = Pick<
  Place,
  "id" | "name" | "location" | "amapReference"
>;

export interface MapMarkerProgress {
  ids: string[];
  loading: boolean;
}

export type MapScope = "viewport" | "nearby";
export type VisitMode = "walk" | "bus";
export type VisitRoute = {
  href: string;
  steps: string[];
  distance?: number;
  seconds?: number;
};

export interface MapSession {
  rememberSelectionCamera: (id: string) => void;
  resetView: () => void;
  setTraffic?: (enabled: boolean) => void;
  locate?: () => Promise<"found" | "unavailable" | "canceled">;
  watchScope?: (
    scope: MapScope,
    onChange: (ids: string[]) => void,
  ) => () => void;
  setSelectedPlace: (id: string | null) => Promise<void>;
  showPlaces: (
    places: readonly MapPlace[],
    selectedId: string | null,
    onProgress: (progress: MapMarkerProgress) => void,
  ) => Promise<void>;
}

export type MapAdapter =
  | { mode: "list-only" }
  | {
      mode: "map";
      mount: (
        container: HTMLElement,
        onSelect: (placeId: string) => void,
        signal: AbortSignal,
      ) => Promise<MapSession>;
      planVisit: (
        from: MapPlace,
        to: MapPlace,
        mode: VisitMode,
        signal: AbortSignal,
      ) => Promise<VisitRoute | null>;
    };

export function createMapAdapter(config: {
  webKey?: string;
  serviceHost?: string;
  initialCenter?: [number, number];
}): MapAdapter {
  const webKey = config.webKey?.trim();
  const host = mapProxy(config.serviceHost ?? "");
  if (!webKey || !host) return { mode: "list-only" };
  const settings = {
    webKey,
    security: { serviceHost: new URL(host, window.location.origin).href },
    ...(config.initialCenter ? { initialCenter: config.initialCenter } : {}),
  };
  return {
    mode: "map",
    mount: (container, onSelect, signal) =>
      mountAmap(settings, container, onSelect, signal),
    planVisit: (from, to, mode, signal) =>
      requestAmapVisit(settings, from, to, mode, signal),
  };
}

export const mapAdapter = createMapAdapter({
  webKey: import.meta.env.VITE_AMAP_WEB_KEY || "",
  serviceHost: import.meta.env.VITE_AMAP_SERVICE_HOST || "",
  ...(city.id === "wuhan" ? { initialCenter: [114.296, 30.581] } : {}),
});

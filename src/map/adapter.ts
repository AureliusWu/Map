import { city } from "../data/content";
import type { Place } from "../domain/schema";
import { mountAmap } from "./amap";

export type MapPlace = Pick<
  Place,
  "id" | "name" | "location" | "amapReference"
>;

export interface MapMarkerProgress {
  ids: string[];
  loading: boolean;
}

export interface MapSession {
  resetView: () => void;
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
    };

export function createMapAdapter(config: {
  webKey?: string;
  serviceHost?: string;
  securityJsCode?: string;
  initialCenter?: [number, number];
}): MapAdapter {
  const webKey = config.webKey?.trim();
  const host = config.serviceHost?.trim().replace(/\/$/, "");
  const securityJsCode = config.securityJsCode?.trim();
  if (!webKey) return { mode: "list-only" };
  if (!host && securityJsCode) {
    return {
      mode: "map",
      mount: (container, onSelect, signal) =>
        mountAmap(
          {
            webKey,
            security: { securityJsCode },
            ...(config.initialCenter
              ? { initialCenter: config.initialCenter }
              : {}),
          },
          container,
          onSelect,
          signal,
        ),
    };
  }
  if (!host) return { mode: "list-only" };
  if (!host.startsWith("/") && !host.startsWith("https://"))
    return { mode: "list-only" };

  let proxy: URL;
  try {
    proxy = new URL(host, window.location.origin);
  } catch {
    return { mode: "list-only" };
  }
  if (proxy.origin !== window.location.origin && proxy.protocol !== "https:")
    return { mode: "list-only" };
  if (
    host.startsWith("//") ||
    !proxy.pathname.endsWith("/_AMapService") ||
    proxy.username ||
    proxy.password ||
    proxy.search ||
    proxy.hash
  )
    return { mode: "list-only" };

  return {
    mode: "map",
    mount: (container, onSelect, signal) =>
      mountAmap(
        {
          webKey,
          security: { serviceHost: proxy.href },
          ...(config.initialCenter
            ? { initialCenter: config.initialCenter }
            : {}),
        },
        container,
        onSelect,
        signal,
      ),
  };
}

export const mapAdapter = createMapAdapter({
  webKey: import.meta.env.VITE_AMAP_WEB_KEY || "",
  serviceHost: import.meta.env.VITE_AMAP_SERVICE_HOST || "",
  securityJsCode: import.meta.env.VITE_AMAP_TEST_SECURITY_CODE || "",
  ...(city.id === "wuhan" ? { initialCenter: [114.296, 30.581] } : {}),
});

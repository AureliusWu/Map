import type { Location } from "../domain/schema";

export interface MapMarker {
  placeId: string;
  label: string;
  position: Location & { accuracy: "exact" | "approximate" };
}

export interface MapCamera {
  center: MapMarker["position"];
  zoom: number;
}

export type MapAdapter =
  | { mode: "list-only"; reason: "missing-config" | "provider-pending" }
  | {
      mode: "map";
      mount: (
        container: HTMLElement,
        onSelect: (placeId: string) => void,
      ) => () => void;
      setMarkers: (markers: readonly MapMarker[]) => void;
      setCamera: (camera: MapCamera) => void;
      setSelection: (placeId: string | null) => void;
    };

export function createMapAdapter(config: {
  webKey?: string;
  serviceHost?: string;
}): MapAdapter {
  return {
    mode: "list-only",
    reason:
      config.webKey?.trim() && config.serviceHost?.trim()
        ? "provider-pending"
        : "missing-config",
  };
}

export const mapAdapter = createMapAdapter({
  webKey: import.meta.env.VITE_AMAP_WEB_KEY || "",
  serviceHost: import.meta.env.VITE_AMAP_SERVICE_HOST || "",
});

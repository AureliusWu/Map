import { List, MapPin } from "lucide-react";
import type { MapAdapter } from "./adapter";

type ListMode = Extract<MapAdapter, { mode: "list-only" }>;

export function MapPanel({ adapter }: { adapter: ListMode }) {
  return (
    <aside className="map-panel" aria-labelledby="map-title">
      <div className="map-panel-header flex items-center justify-between gap-3">
        <h2 id="map-title" className="flex items-center gap-2">
          <MapPin size={18} aria-hidden="true" /> 地图视图
        </h2>
        <span className="mode-indicator">
          <span aria-hidden="true" />
          列表模式
        </span>
      </div>
      <div className="map-empty">
        <div className="map-icon">
          <List size={25} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <p className="map-empty-title">地图尚未启用</p>
        <p className="map-empty-copy">
          {adapter.reason === "missing-config"
            ? "地图需配置高德 Key，当前展示地点列表。"
            : "高德地图接入安排在 R2，当前展示地点列表。"}
        </p>
      </div>
      <div className="map-panel-footer flex justify-between gap-3">
        <span>当前范围</span>
        <strong>湖北 · 武汉 · 汉口</strong>
      </div>
    </aside>
  );
}

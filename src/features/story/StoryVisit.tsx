import { useEffect, useRef, useState } from "react";
import type { Place } from "../../domain/schema";
import { mapAdapter, type VisitMode, type VisitRoute } from "../../map/adapter";

export function StoryVisit({ from, to }: { from: Place; to: Place }) {
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [mode, setMode] = useState<VisitMode>("walk");
  const [route, setRoute] = useState<VisitRoute | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function plan() {
    if (mapAdapter.mode !== "map") return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setStatus("loading");
    setRoute(null);
    try {
      const result = await mapAdapter.planVisit(
        from,
        to,
        mode,
        controller.signal,
      );
      if (!controller.signal.aborted) setRoute(result);
    } catch {
      // The stop links remain available if the SDK or routing service fails.
    } finally {
      if (!controller.signal.aborted) setStatus("done");
    }
  }

  const hasResult = Boolean(
    route &&
    (route.distance !== undefined ||
      route.seconds !== undefined ||
      route.steps.length),
  );
  return (
    <section
      className="paper-panel story-visit"
      aria-labelledby="story-visit-heading"
    >
      <h2 id="story-visit-heading">沿江到访路线</h2>
      <p>
        {from.name} → {to.name}。以下为现代到访建议，行前可查场馆开放信息。
      </p>
      <ol>
        {[from, to].map((place) => (
          <li key={place.id}>
            {place.amapReference ? (
              <a
                href={`https://www.amap.com/place/${place.amapReference.poiId}`}
                target="_blank"
                rel="noreferrer"
              >
                {place.name} · 高德地点页
              </a>
            ) : (
              place.name
            )}
            {place.address && <span> · {place.address}</span>}
          </li>
        ))}
      </ol>
      {mapAdapter.mode === "map" && (
        <div className="story-route-actions">
          <label>
            交通方式
            <select
              value={mode}
              onChange={(event) => {
                request.current?.abort();
                setMode(event.target.value === "bus" ? "bus" : "walk");
                setRoute(null);
                setStatus("idle");
              }}
            >
              <option value="walk">步行</option>
              <option value="bus">公交接驳</option>
            </select>
          </label>
          <button
            type="button"
            className="text-link"
            disabled={status === "loading"}
            onClick={plan}
          >
            查询到访路线
          </button>
        </div>
      )}
      {status === "loading" && <p role="status">正在查询高德路线…</p>}
      {status === "done" && !hasResult && (
        <p role="status">站内路线暂不可用，可从高德继续查询。</p>
      )}
      {route && (
        <div className="story-route-result">
          {hasResult && (
            <p role="status">
              {route.distance !== undefined && (
                <>
                  约{" "}
                  {(route.distance / 1000).toLocaleString("zh-CN", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  公里{" "}
                </>
              )}
              {route.seconds !== undefined && (
                <>约 {Math.ceil(route.seconds / 60)} 分钟</>
              )}
            </p>
          )}
          {route.steps.length > 0 && (
            <ol>
              {route.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          )}
          <a
            className="text-link"
            href={route.href}
            target="_blank"
            rel="noreferrer"
          >
            在高德打开路线
          </a>
        </div>
      )}
    </section>
  );
}

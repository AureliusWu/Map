import { useState } from "react";
import type { PlaceRepository } from "../../data/repository";
import type { Media } from "../../domain/schema";
import { formatTime } from "../../domain/time";

type Comparison = ReturnType<PlaceRepository["readComparisons"]>[number];

function Photo({ entry }: { entry: Media }) {
  return (
    <img
      src={
        entry.localPath
          ? `${import.meta.env.BASE_URL}${entry.localPath.replace(/^\//, "")}`
          : undefined
      }
      alt={entry.title}
      width={entry.width}
      height={entry.height}
      loading="lazy"
      decoding="async"
    />
  );
}

function Credit({ entry }: { entry: Media }) {
  return (
    <figcaption>
      <strong>{formatTime(entry.time)}</strong>
      <span>{entry.attribution}</span>
      <a
        className="text-link"
        href={entry.referenceUrl}
        target="_blank"
        rel="noreferrer"
      >
        原图与许可
      </a>
    </figcaption>
  );
}

function AlignedPair({ older, newer }: { older: Media; newer: Media }) {
  const [position, setPosition] = useState(50);
  return (
    <>
      <div className="aligned-pair">
        <Photo entry={older} />
        <div style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
          <Photo entry={newer} />
        </div>
      </div>
      <label className="comparison-range">
        <span>调整新旧影像比例</span>
        <input
          type="range"
          min={0}
          max={100}
          value={position}
          onChange={(event) => setPosition(event.currentTarget.valueAsNumber)}
        />
      </label>
    </>
  );
}

export function PhotoComparisons({
  comparisons,
}: {
  comparisons: Comparison[];
}) {
  if (!comparisons.length) return null;
  return (
    <section
      className="paper-panel comparison-panel"
      aria-labelledby="comparison-heading"
    >
      <h2 id="comparison-heading">今昔对照</h2>
      {comparisons.map(({ older, newer, mode, note }) => (
        <div key={`${older.id}-${newer.id}`}>
          <h3>{mode === "aligned" ? "滑动对比" : "并排对照"}</h3>
          <p>{note}</p>
          {mode === "aligned" && <AlignedPair older={older} newer={newer} />}
          <div className="comparison-grid">
            {[older, newer].map((entry) => (
              <figure key={entry.id}>
                {mode === "side-by-side" && <Photo entry={entry} />}
                <Credit entry={entry} />
              </figure>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

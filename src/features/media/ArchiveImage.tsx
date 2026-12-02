import type { Media, Source } from "../../domain/schema";
import { formatTime } from "../../domain/time";

export function ArchiveImage({ image }: { image: Media }) {
  return (
    <figure className="archive-image" id={`media-${image.id}`} tabIndex={-1}>
      <img
        src={
          image.localPath
            ? `${import.meta.env.BASE_URL}${image.localPath.replace(/^\//, "")}`
            : undefined
        }
        alt={image.title}
        loading="lazy"
        width={image.width}
        height={image.height}
        decoding="async"
      />
      <figcaption>
        <strong>{image.title}</strong>
        <span>拍摄年代 · {formatTime(image.time)}</span>
        <span>
          {image.attribution} ·{" "}
          {image.licenseUrl ? (
            <a
              className="text-link"
              href={image.licenseUrl}
              target="_blank"
              rel="noreferrer"
            >
              {image.license}
            </a>
          ) : (
            image.license
          )}
        </span>
        {image.modifications && <span>{image.modifications}</span>}
        <a
          className="text-link"
          href={image.referenceUrl}
          target="_blank"
          rel="noreferrer"
        >
          查看原图与许可
        </a>
      </figcaption>
    </figure>
  );
}

export function ArchiveReference({
  image,
  source,
}: {
  image: Media;
  source: Source | undefined;
}) {
  return (
    <div className="archive-reference" id={`media-${image.id}`} tabIndex={-1}>
      <p className="timeline-date">{formatTime(image.time)}</p>
      <h3>{image.title}</h3>
      {source && (
        <p>
          {source.institution}
          {source.archiveId ? ` · ${source.archiveId}` : ""}
        </p>
      )}
      {image.attribution && <p>{image.attribution}</p>}
      <a
        className="text-link"
        href={image.referenceUrl}
        target="_blank"
        rel="noreferrer"
      >
        到来源站查看原图
      </a>
    </div>
  );
}

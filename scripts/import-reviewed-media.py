"""Import reviewed Commons photographs. Requires Pillow; no credentials needed."""
import hashlib
import io
import json
import time
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
BATCH = ROOT / "docs/media-batch-20261201.json"
DATE = "2026-12-01"

def dump(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def main():
    records = json.loads(BATCH.read_text(encoding="utf-8"))
    for row in records:
        ident = row["id"]
        place = ROOT / "content/places" / (row["placeId"] + ".json")
        media = ROOT / "content/media" / (ident + ".json")
        source_id = "commons-" + ident
        source = ROOT / "content/sources" / (source_id + ".json")
        target = ROOT / "public/media" / (ident + ".webp")
        record = json.loads(place.read_text(encoding="utf-8"))
        if media.exists() or source.exists() or target.exists():
            if media.exists() and source.exists() and target.exists() and ident in record["mediaIds"]:
                print("Already imported:", ident)
                continue
            raise RuntimeError("Partial import or ID collision: " + ident)
        filename = row["file"].replace(" ", "_")
        digest = hashlib.md5(filename.encode("utf-8")).hexdigest()
        encoded = quote(filename, safe="")
        original = f"https://upload.wikimedia.org/wikipedia/commons/{digest[0]}/{digest[:2]}/{encoded}"
        reference = "https://commons.wikimedia.org/wiki/File:" + encoded
        req = Request(original, headers={"User-Agent": "ChronoMap-media-import/1.0 (https://github.com/AureliusWu/Map)"})
        for attempt in range(3):
            try:
                with urlopen(req, timeout=60) as response:
                    if not response.headers.get_content_type().startswith("image/"):
                        raise ValueError("Not an image: " + ident)
                    data = response.read(35 * 1024 * 1024 + 1)
                    if len(data) > 35 * 1024 * 1024:
                        raise ValueError("Image exceeds 35 MiB")
                break
            except OSError:
                if attempt == 2:
                    raise
                time.sleep(5 * (attempt + 1))
        with Image.open(io.BytesIO(data)) as raw:
            image = ImageOps.exif_transpose(raw).convert("RGB")
            image.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
            width, height = image.size
            image.save(target, "WEBP", quality=83, method=6)
        dump(source, {"id": source_id, "title": "Wikimedia Commons · " + row["title"], "institution": "Wikimedia Commons / " + row["author"], "url": reference, "accessedAt": DATE, "type": "primary", "notes": "原始文件页记录拍摄年份、作者及 " + row["license"] + " 授权。"})
        dump(media, {"id": ident, "placeId": row["placeId"], "type": "image", "title": row["title"], "time": {"precision": "exact", "startYear": row["year"]}, "originalUrl": original, "referenceUrl": reference, "author": row["author"], "rightsHolder": row["author"], "license": row["license"], "licenseUrl": row["licenseUrl"], "attribution": row["author"], "reuseAllowed": True, "viewMatch": "unknown", "localPath": "/media/" + target.name, "modifications": "缩放并转为 WebP，保留完整画面。", "width": width, "height": height, "sourceIds": [source_id]})
        record["mediaIds"].append(ident)
        dump(place, record)
        print("Imported:", ident, width, height)
        time.sleep(2)

if __name__ == "__main__":
    main()

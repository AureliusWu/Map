import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { loadRepository } from "../src/data/content";
import { validateContent } from "../src/data/validate";
import { PhotoComparisons } from "../src/features/place/PhotoComparisons";

const repository = await loadRepository();
const place = repository.findPlaceBySlug("dazhimen-station")!;
const pair = repository.readComparisons(place)[0]!;
const media = [pair.older, pair.newer];
const content = {
  places: [{ ...place, eventIds: [], mediaIds: media.map(({ id }) => id) }],
  events: [],
  media,
  sources: repository.listSources([
    ...new Set([
      ...place.sourceIds,
      ...media.flatMap(({ sourceIds }) => sourceIds),
    ]),
  ]),
  stories: [],
};

describe("影像配对", () => {
  it("接受已授权的异年照片，拒绝将不同画幅和机位标为滑动对比", () => {
    expect(validateContent(content).places[0]?.comparisons?.[0]?.mode).toBe(
      "side-by-side",
    );
    const raw = structuredClone(content);
    raw.places[0]!.comparisons![0]!.mode = "aligned";
    expect(() => validateContent(raw)).toThrow("须核查匹配机位与画幅");
  });

  it("拒绝颠倒年代和缺少可复用声明的影像", () => {
    const raw = structuredClone(content);
    const comparison = raw.places[0]!.comparisons![0]!;
    [comparison.olderMediaId, comparison.newerMediaId] = [
      comparison.newerMediaId,
      comparison.olderMediaId,
    ];
    expect(() => validateContent(raw)).toThrow("须有明确且不同的年代");
    raw.media[0]!.reuseAllowed = false;
    delete raw.media[0]!.localPath;
    expect(() => validateContent(raw)).toThrow("须引用两张有许可");
  });

  it("更新滑动比例时裁切配准图层", () => {
    render(<PhotoComparisons comparisons={[{ ...pair, mode: "aligned" }]} />);
    const slider = screen.getByRole("slider", { name: "调整新旧影像比例" });
    fireEvent.change(slider, { target: { value: "75" } });
    const overlay = screen.getByRole("img", {
      name: pair.newer.title,
    }).parentElement;
    expect(overlay).toHaveStyle({ clipPath: "inset(0 25% 0 0)" });
  });
});

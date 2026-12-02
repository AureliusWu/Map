import { describe, expect, it } from "vitest";
import { readCityPackage } from "../scripts/content-io";
import { createResearchData, createResearchIndex } from "../src/data/research";

const { city, content } = readCityPackage(process.cwd());
const graph = createResearchData(city, content);
const index = createResearchIndex(graph);

describe("史料关系与检索", () => {
  it("年份和地点可同时匹配事件与影像，区间保留来源记录", () => {
    const bridge = index.search("长江大桥１９５７年").map(({ id }) => id);
    expect(bridge).toEqual(
      expect.arrayContaining([
        "wuhan-yangtze-bridge-opened",
        "yangtze-bridge-1957-archive",
      ]),
    );
    expect(index.search("大智门 1911", "image").map(({ id }) => id)).toEqual([
      "dazhimen-station-1911-archive",
    ]);
    expect(
      index.search("花旗银行 1924", "image").map(({ id }) => id),
    ).toContain("hankou-citibank-1923-1924-archive");
    expect(index.search("江汉关 1931年至1924年")).toEqual([]);
  });

  it("从两端可追溯事件关联，并区分专题的编排", () => {
    const a = "wuhan-yangtze-bridge-opened";
    const b = "dazhimen-station-waiting-hall";
    const forward = index.neighbors(a).find(({ record }) => record.id === b);
    const backward = index.neighbors(b).find(({ record }) => record.id === a);
    expect(forward?.outgoing).toBe(true);
    expect(backward?.outgoing).toBe(false);
    expect(forward?.link).toBe(backward?.link);
    expect(forward?.link.sourceIds).toEqual([
      "wuhan-dazhimen-railway-context",
      "wuhan-bridge-railway-connections",
    ]);
    expect(
      index.neighbors(a).some(({ link }) => link.kind === "story-event"),
    ).toBe(true);
  });

  it("关系快照的条目和出处可完整回查，草稿不会收录", () => {
    for (const link of graph.links) {
      expect(index.find(link.from)).toBeDefined();
      expect(index.find(link.to)).toBeDefined();
      link.sourceIds.forEach((id) =>
        expect(index.find(id)?.kind).toBe("source"),
      );
    }
    const eventId = "wuhan-yangtze-bridge-opened";
    const modified = {
      ...content,
      events: content.events.map((event) =>
        event.id === eventId
          ? { ...event, verificationStatus: "draft" as const }
          : event,
      ),
    };
    const result = createResearchIndex(createResearchData(city, modified));
    expect(result.find(eventId)).toBeUndefined();
    expect(
      result
        .neighbors("dazhimen-station-waiting-hall")
        .some(({ record }) => record.id === eventId),
    ).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import waterTower from "../content/places/hankou-water-tower.json";
import waterMapSource from "../content/sources/amap-hankou-water-tower.json";
import waterSource from "../content/sources/wuhan-water-1909.json";
import {
  mediaSchema,
  placeSchema,
  sourceSchema,
  timeRangeSchema,
} from "../src/domain/schema";
import { evidenceDecade, formatTime } from "../src/domain/time";
import { loadRepository } from "../src/data/content";
import { validateCityPackage, validateContent } from "../src/data/validate";
import type { RawContent } from "../src/data/validate";

const place = {
  ...waterTower,
  sourceIds: [waterSource.id],
  eventIds: [],
  mediaIds: [],
};
const raw: RawContent = {
  places: [place],
  sources: [waterSource, waterMapSource],
  events: [],
  media: [],
  stories: [],
};

describe("档案校验", () => {
  it("城市资料包使用各自的行政区，旧版资料仍按武汉校验", () => {
    const differentDistrict = {
      ...raw,
      places: [{ ...place, districts: ["示例区"] }],
    };
    const archive = {
      format: "chronomap-city",
      schemaVersion: 1,
      city: {
        id: "example",
        name: "测试档案",
        region: "测试",
        districts: ["示例区"],
      },
      content: differentDistrict,
    };
    expect(validateCityPackage(archive).content.places[0]?.districts).toEqual([
      "示例区",
    ]);
    expect(() => validateContent(differentDistrict)).toThrow(/未列出的行政区/);
    expect(() =>
      validateCityPackage({ ...archive, schemaVersion: 2 }),
    ).toThrow();
  });
  it("接受有来源且坐标未填写的地点", () => {
    expect(placeSchema.parse(place).location).toBeUndefined();
    expect(validateContent(raw).places).toHaveLength(1);
  });

  it("拒绝缺少来源或核阅日期的已核验条目", () => {
    expect(placeSchema.safeParse({ ...place, sourceIds: [] }).success).toBe(
      false,
    );
    expect(
      placeSchema.safeParse({ ...place, lastVerifiedAt: null }).success,
    ).toBe(false);
  });

  it("拒绝重复 ID 和地点 slug", () => {
    expect(() => validateContent({ ...raw, places: [place, place] })).toThrow(
      /重复 ID/,
    );
    expect(() =>
      validateContent({
        ...raw,
        places: [place, { ...place, id: "another-place" }],
      }),
    ).toThrow(/重复 slug/);
  });

  it.each([
    "invalid",
    "javascript:alert(1)",
    "https://user:secret@example.com/",
  ])("拒绝无效或带凭据的来源 URL %s", (url) => {
    expect(sourceSchema.safeParse({ ...waterSource, url }).success).toBe(false);
  });

  it("拒绝未关联的地点来源及不存在的事件", () => {
    expect(() => validateContent({ ...raw, sources: [] })).toThrow(
      waterSource.id,
    );
    expect(() =>
      validateContent({
        ...raw,
        places: [{ ...place, eventIds: ["not-found"] }],
      }),
    ).toThrow("not-found");
  });

  it("高德点位必须引用有效的来源 ID", () => {
    expect(() => validateContent({ ...raw, sources: [waterSource] })).toThrow(
      waterMapSource.id,
    );
  });

  it("拒绝归属其他地点的事件及 WGS84 坐标", () => {
    const input = {
      ...raw,
      places: [
        { ...place, eventIds: ["event-a"] },
        { ...place, id: "other-place", slug: "other-place" },
      ],
      events: [
        {
          id: "event-a",
          placeId: "other-place",
          title: "测试事件",
          description: "校验测试用例",
          time: { precision: "unknown" },
          category: "construction",
          sourceIds: [waterSource.id],
          verificationStatus: "draft",
          lastVerifiedAt: null,
        },
      ],
    };
    expect(() => validateContent(input)).toThrow(/归属该条目/);
    const location = {
      lng: 0,
      lat: 0,
      accuracy: "unknown",
      crs: "WGS84",
      sourceIds: [waterSource.id],
      notes: "校验测试用例",
    };
    expect(placeSchema.safeParse({ ...place, location }).success).toBe(false);
    expect(
      placeSchema.safeParse({
        ...place,
        location: { ...location, crs: "GCJ02", lat: 91 },
      }).success,
    ).toBe(false);
  });

  it("拒绝将权利信息待核验的媒体标为可重用或复制入库", () => {
    const media = {
      id: "image",
      placeId: place.id,
      type: "image",
      title: "测试图片",
      time: { precision: "unknown" },
      originalUrl: waterSource.url,
      referenceUrl: waterSource.url,
      author: null,
      rightsHolder: null,
      license: null,
      attribution: null,
      viewMatch: "unknown",
      sourceIds: [waterSource.id],
      reuseAllowed: false,
    };
    expect(mediaSchema.safeParse(media).success).toBe(true);
    expect(
      mediaSchema.safeParse({ ...media, localPath: "/media/sample.webp" })
        .success,
    ).toBe(false);
    expect(
      mediaSchema.safeParse({ ...media, reuseAllowed: true }).success,
    ).toBe(false);
  });
});

describe("时间语义", () => {
  it("覆盖事件范围所跨年代，近似年沿用标注年代，未知时间不匹配具体年代", () => {
    expect(
      evidenceDecade({ precision: "range", startYear: 1919, endYear: 1920 }),
    ).toEqual([1910, 1920]);
    expect(
      evidenceDecade({ precision: "approximate", startYear: 1901 }),
    ).toEqual([1900]);
    expect(evidenceDecade({ precision: "unknown" })).toEqual([]);
  });

  it("以资料提供的时间精度显示未知、约略年份与范围", () => {
    expect(formatTime({ precision: "unknown" })).toBe("年代待核实");
    expect(formatTime({ precision: "approximate", startYear: 1930 })).toBe(
      "约 1930 年",
    );
    expect(
      formatTime({ precision: "range", startYear: 1930, endYear: 1934 }),
    ).toBe("1930–1934 年");
    expect(
      timeRangeSchema.safeParse({
        precision: "range",
        startYear: 1930,
        endYear: 1929,
      }).success,
    ).toBe(false);
    expect(
      timeRangeSchema.safeParse({ precision: "unknown", startYear: 1930 })
        .success,
    ).toBe(false);
  });
});

describe("地点 Repository", () => {
  const repo = loadRepository();
  it("支持全量、名称或旧名查询和无匹配结果", () => {
    expect(repo.searchPlaces("")).toEqual(repo.listPlaces());
    expect(repo.searchPlaces("  ")).toEqual(repo.listPlaces());
    expect(repo.searchPlaces("江汉关").map(({ name }) => name)).toEqual([
      "江汉关博物馆",
    ]);
    expect(repo.searchPlaces(" 夷 玛 街 ").map(({ name }) => name)).toEqual([
      "黎黄陂路街区",
    ]);
    expect(repo.searchPlaces("黄鹤楼").map(({ id }) => id)).toEqual([
      "yellow-crane-tower-park",
    ]);
  });

  it("年代使用资料实际记录的时间，支持和类别、关键词叠加", () => {
    expect(
      repo
        .searchPlaces("", { decade: 1920, category: "museum" })
        .map(({ id }) => id),
    ).toEqual([
      "august-seven-conference",
      "fifth-congress-wuchang",
      "jianghan-customs-museum",
      "wuhan-cpc-central-office",
    ]);
    expect(
      repo
        .searchPlaces("黄陂", { category: "district", decade: 2020 })
        .map(({ id }) => id),
    ).toEqual(["lihuangpi-road"]);
    expect(
      repo.searchPlaces("汉口水塔", {
        decade: 2010,
        category: "infrastructure",
      }),
    ).toEqual([]);
  });

  it("按 slug 查询并按年代排列事件", () => {
    const entry = repo.findPlaceBySlug("jianghan-customs-museum");
    if (!entry) throw new Error("种子档案缺失");
    expect(repo.listEvents(entry).map(({ time }) => formatTime(time))).toEqual([
      "1924 年",
      "2015 年",
    ]);
    expect(repo.findPlaceBySlug("missing")).toBeUndefined();
  });
});

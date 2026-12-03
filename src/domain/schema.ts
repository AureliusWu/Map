import { z } from "zod";

const text = z.string().trim().min(1);
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const ids = z.array(id);
const sourceIds = ids.min(1);
const year = z.number().int().min(1).max(9999);
const date = z.iso.date();
export const webUrl = z
  .url({ protocol: /^https?$/, hostname: z.regexes.domain })
  .refine((value) => {
    try {
      const url = new URL(value);
      return !url.username && !url.password;
    } catch {
      return false;
    }
  }, "URL 不可包含凭据");
const status = z.enum(["draft", "verified", "disputed"]);
const review = { verificationStatus: status, lastVerifiedAt: date.nullable() };

function validateReview(
  value: { verificationStatus: string; lastVerifiedAt: string | null },
  ctx: z.RefinementCtx,
) {
  if (value.verificationStatus !== "draft" && !value.lastVerifiedAt) {
    ctx.addIssue({
      code: "custom",
      path: ["lastVerifiedAt"],
      message: "已核验或有争议的条目须记录核验日期",
    });
  }
}

export const timeRangeSchema = z
  .discriminatedUnion("precision", [
    z.strictObject({ precision: z.literal("unknown") }),
    z.strictObject({
      precision: z.literal("exact"),
      startYear: year,
      endYear: year.optional(),
    }),
    z.strictObject({
      precision: z.literal("approximate"),
      startYear: year,
      endYear: year.optional(),
    }),
    z.strictObject({
      precision: z.literal("range"),
      startYear: year,
      endYear: year,
    }),
  ])
  .superRefine((value, ctx) => {
    if (
      value.precision !== "unknown" &&
      value.endYear !== undefined &&
      (value.endYear < value.startYear ||
        (value.precision === "range" && value.endYear === value.startYear))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endYear"],
        message: "结束年份必须符合时间精度与先后顺序",
      });
    }
  });

export const locationSchema = z.strictObject({
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
  crs: z.literal("GCJ02"),
  accuracy: z.enum(["exact", "approximate", "unknown"]),
  sourceIds,
  notes: text,
});

export const amapReferenceSchema = z.strictObject({
  poiId: z.string().regex(/^[A-Z0-9]{10}$/),
  accuracy: z.enum(["exact", "approximate"]),
  onDemand: z.literal(true).optional(),
  sourceIds,
  notes: text,
});

export const districtSchema = z.enum([
  "江岸区",
  "江汉区",
  "硚口区",
  "汉阳区",
  "武昌区",
  "青山区",
  "洪山区",
  "东西湖区",
  "汉南区",
  "蔡甸区",
  "江夏区",
  "黄陂区",
  "新洲区",
  "东湖高新区",
]);

export const citySchema = z
  .strictObject({
    id,
    name: text,
    region: text,
    districts: z
      .array(text)
      .refine(
        (values) => new Set(values).size === values.length,
        "城市行政区不能重复",
      ),
    districtGroups: z
      .array(
        z.strictObject({ id, name: text, districts: z.array(text).min(1) }),
      )
      .optional(),
  })
  .superRefine((city, ctx) => {
    const districts = new Set(city.districts);
    const grouped = new Set<string>();
    const groups = new Set<string>();
    city.districtGroups?.forEach((group, groupIndex) => {
      if (groups.has(group.id))
        ctx.addIssue({
          code: "custom",
          path: ["districtGroups", groupIndex, "id"],
          message: "档案分区 ID 不能重复",
        });
      groups.add(group.id);
      group.districts.forEach((district, districtIndex) => {
        if (!districts.has(district) || grouped.has(district))
          ctx.addIssue({
            code: "custom",
            path: ["districtGroups", groupIndex, "districts", districtIndex],
            message: `档案分区行政区须已登记且只能分配一次：${district}`,
          });
        grouped.add(district);
      });
    });
  });
export type City = z.infer<typeof citySchema>;

const comparisonSchema = z.strictObject({
  olderMediaId: id,
  newerMediaId: id,
  mode: z.enum(["side-by-side", "aligned"]),
  note: text,
  reviewedAt: date,
});

export const placeSchema = z
  .strictObject({
    id,
    slug: id,
    name: text,
    aliases: z.array(text),
    summary: text,
    description: text,
    category: z.enum([
      "museum",
      "infrastructure",
      "district",
      "architecture",
      "site",
    ]),
    districts: z.array(text).min(1).optional(),
    recordedPeriod: text.optional(),
    address: text.optional(),
    location: locationSchema.optional(),
    amapReference: amapReferenceSchema.optional(),
    existence: timeRangeSchema,
    historicalNames: z.array(
      z.strictObject({ name: text, time: timeRangeSchema, sourceIds }),
    ),
    eventIds: ids,
    mediaIds: ids,
    comparisons: z.array(comparisonSchema).optional(),
    sourceIds,
    ...review,
  })
  .superRefine(validateReview);

export const eventSchema = z
  .strictObject({
    id,
    placeId: id,
    title: text,
    description: text,
    time: timeRangeSchema,
    category: z.enum([
      "construction",
      "meeting",
      "relocation",
      "opening",
      "renaming",
      "protection",
      "renewal",
    ]),
    sourceIds,
    relatedEvents: z
      .array(z.strictObject({ eventId: id, note: text, sourceIds }))
      .optional(),
    ...review,
  })
  .superRefine(validateReview);

export const mediaSchema = z
  .strictObject({
    id,
    placeId: id,
    type: z.literal("image"),
    title: text,
    time: timeRangeSchema,
    originalUrl: webUrl,
    referenceUrl: webUrl,
    author: text.nullable(),
    rightsHolder: text.nullable(),
    license: text.nullable(),
    licenseUrl: webUrl.optional(),
    modifications: text.optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    attribution: text.nullable(),
    reuseAllowed: z.boolean(),
    viewMatch: z.enum(["matched", "approximate", "unknown"]),
    localPath: z
      .string()
      .regex(
        /^\/media\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:avif|webp|png|jpe?g)$/,
      )
      .optional(),
    sourceIds,
  })
  .superRefine((value, ctx) => {
    if ((value.width === undefined) !== (value.height === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["height"],
        message: "影像尺寸须同时填写宽度和高度",
      });
    }
    if (value.localPath && !value.reuseAllowed) {
      ctx.addIssue({
        code: "custom",
        path: ["localPath"],
        message: "未许可媒体不得入库",
      });
    }
    if (value.reuseAllowed) {
      for (const key of [
        "author",
        "rightsHolder",
        "license",
        "attribution",
      ] as const) {
        if (!value[key] || /^(?:unknown|未知|待核验)$/i.test(value[key])) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: "可重用媒体须记录可核验的权利信息",
          });
        }
      }
    }
  });

export const sourceSchema = z.strictObject({
  id,
  title: text,
  institution: text,
  url: webUrl,
  accessedAt: date,
  type: z.enum(["primary", "institutional", "press", "other"]),
  archiveId: text.optional(),
  notes: text.optional(),
});

export type TimeRange = z.infer<typeof timeRangeSchema>;
export type Location = z.infer<typeof locationSchema>;
export type Place = z.infer<typeof placeSchema>;
export type AmapReference = z.infer<typeof amapReferenceSchema>;
export type Event = z.infer<typeof eventSchema>;
export type Media = z.infer<typeof mediaSchema>;
export type Source = z.infer<typeof sourceSchema>;

export const storySchema = z.strictObject({
  id,
  slug: id,
  title: text,
  summary: text,
  steps: z
    .array(z.strictObject({ placeId: id, eventIds: ids.min(1), prompt: text }))
    .min(2),
});

export type Story = z.infer<typeof storySchema>;

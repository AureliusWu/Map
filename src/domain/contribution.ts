import { z } from "zod";
import { webUrl } from "./schema.ts";

export const contributionSchema = z.strictObject({
  version: z.literal(1),
  id: z.uuidv4(),
  placeId: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(150),
  kind: z.enum(["correction", "addition"]),
  message: z.string().trim().min(1).max(2000),
  sourceUrl: webUrl.refine((value) => value.length <= 2048),
});

export const decisionSchema = z.strictObject({
  revision: z.number().int().nonnegative(),
  decision: z.enum(["accepted", "declined", "withdrawn"]),
  note: z.string().trim().min(1).max(1000),
});

export type Contribution = z.infer<typeof contributionSchema>;
export type Decision = z.infer<typeof decisionSchema>;

import type { Place, Source } from "../domain/schema";

export const categoryLabels: Record<Place["category"], string> = {
  museum: "博物馆",
  infrastructure: "工业遗产",
  district: "历史街区",
  architecture: "历史建筑",
  site: "遗址与纪念地",
};

export const statusLabels: Record<Place["verificationStatus"], string> = {
  verified: "来源已核验",
  draft: "待核验",
  disputed: "有争议",
};

export const sourceLabels: Record<Source["type"], string> = {
  primary: "原始资料",
  institutional: "机构资料",
  press: "媒体报道",
  other: "其他资料",
};

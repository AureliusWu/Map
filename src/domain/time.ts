import type { TimeRange } from "./schema";

export function formatTime(time: TimeRange): string {
  if (time.precision === "unknown") return "年代待核实";
  const years =
    time.endYear && time.endYear !== time.startYear
      ? `${time.startYear}–${time.endYear} 年`
      : `${time.startYear} 年`;
  return time.precision === "approximate" ? `约 ${years}` : years;
}

export function compareTime(first: TimeRange, second: TimeRange): number {
  const firstYear = first.precision === "unknown" ? 10000 : first.startYear;
  const secondYear = second.precision === "unknown" ? 10000 : second.startYear;
  return firstYear - secondYear;
}

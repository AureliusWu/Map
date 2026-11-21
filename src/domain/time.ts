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

export function evidenceDecade(time: TimeRange): number[] {
  if (time.precision === "unknown") return [];
  const start = Math.floor(time.startYear / 10) * 10;
  const end = Math.floor((time.endYear ?? time.startYear) / 10) * 10;
  return Array.from(
    { length: (end - start) / 10 + 1 },
    (_, index) => start + index * 10,
  );
}

export function formatDecade(decade: number): string {
  return decade === 0 ? "公元 1–9 年" : `${decade} 年代`;
}

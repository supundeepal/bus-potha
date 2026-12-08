import { todayLK } from "./format";

/** Add days to a YYYY-MM-DD date string. */
export function addDays(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from today (Sri Lanka) until `date`. Negative = already past. */
export function daysUntil(date: string): number {
  return Math.round((Date.parse(date + "T00:00:00Z") - Date.parse(todayLK() + "T00:00:00Z")) / 86_400_000);
}

export const isIsoDate = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

// Sri Lanka formatting helpers. All business dates use Asia/Colombo.
export const TIME_ZONE = "Asia/Colombo";

/** Today's date in Sri Lanka as YYYY-MM-DD (same as public.today_lk() in the DB). */
export function todayLK(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

/** First day of the current month in Sri Lanka, YYYY-MM-DD. */
export function monthStartLK(now: Date = new Date()): string {
  return todayLK(now).slice(0, 8) + "01";
}

/** Rs. 12,345.50  (no decimals when the amount is whole) */
export function formatLKR(amount: number | string | null | undefined): string {
  const n = Number(amount ?? 0);
  return (
    "Rs. " +
    n.toLocaleString("en-LK", {
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

export function formatDateLK(value: string | Date, locale: "si" | "en" = "si"): string {
  const d = typeof value === "string" && value.length === 10 ? new Date(value + "T00:00:00+05:30") : new Date(value);
  return new Intl.DateTimeFormat(locale === "si" ? "si-LK" : "en-GB", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatTimeLK(value: string | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(value));
}

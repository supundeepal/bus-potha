import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/dates";
import { todayLK } from "@/lib/format";

/** One bus, one day — from the database view v_bus_daily_summary. */
export type DaySummary = {
  bus_id: string;
  day: string;
  trips: number;
  income: number;
  expenses: number;
  fuel_cost: number;
  fuel_litres: number;
  wages: number;
  profit: number;
  km: number | null;
};

/** km_litres = litres bought on days whose km is known (for a fair km/litre). */
export type Totals = Omit<DaySummary, "bus_id" | "day"> & { km_litres: number };

export type Period = "today" | "yesterday" | "week" | "month" | "lastmonth";
export const PERIODS: Period[] = ["today", "yesterday", "week", "month", "lastmonth"];

/** First and last date (inclusive) of a period, Sri Lanka time. */
export function periodRange(p: Period, today = todayLK()): { from: string; to: string } {
  const monthStart = today.slice(0, 8) + "01";
  switch (p) {
    case "yesterday": {
      const y = addDays(today, -1);
      return { from: y, to: y };
    }
    case "week": {
      // Week starts on Monday
      const dow = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7;
      return { from: addDays(today, -dow), to: today };
    }
    case "month":
      return { from: monthStart, to: today };
    case "lastmonth": {
      const lastEnd = addDays(monthStart, -1);
      return { from: lastEnd.slice(0, 8) + "01", to: lastEnd };
    }
    default:
      return { from: today, to: today };
  }
}

export async function getDailySummaries(orgId: string, from: string, to: string, busId?: string): Promise<DaySummary[]> {
  const supabase = await createClient();
  let q = supabase.from("v_bus_daily_summary").select("*").eq("org_id", orgId).gte("day", from).lte("day", to);
  if (busId) q = q.eq("bus_id", busId);
  const { data } = await q.order("day", { ascending: false });
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    bus_id: r.bus_id as string,
    day: r.day as string,
    trips: Number(r.trips),
    income: Number(r.income),
    expenses: Number(r.expenses),
    fuel_cost: Number(r.fuel_cost),
    fuel_litres: Number(r.fuel_litres),
    wages: Number(r.wages),
    profit: Number(r.profit),
    km: r.km === null ? null : Number(r.km),
  }));
}

export function sumUp(rows: DaySummary[]): Totals {
  const t: Totals = { trips: 0, income: 0, expenses: 0, fuel_cost: 0, fuel_litres: 0, wages: 0, profit: 0, km: null, km_litres: 0 };
  for (const r of rows) {
    t.trips += r.trips;
    t.income += r.income;
    t.expenses += r.expenses;
    t.fuel_cost += r.fuel_cost;
    t.fuel_litres += r.fuel_litres;
    t.wages += r.wages;
    t.profit += r.profit;
    if (r.km !== null) {
      t.km = (t.km ?? 0) + r.km;
      t.km_litres += r.fuel_litres;
    }
  }
  return t;
}

/** Every date from `from` to `to` (inclusive). */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** km per litre, only when both are known. */
export function kmPerLitre(t: Pick<Totals, "km" | "km_litres">): string | null {
  if (!t.km || !t.km_litres) return null;
  return (t.km / t.km_litres).toFixed(1);
}

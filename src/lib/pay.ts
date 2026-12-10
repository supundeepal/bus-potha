// Staff pay: settings, the suggested day wage, and monthly summaries.
// Plain functions only (no database), so both server and client code can use them.
import type { PayType } from "@/lib/types";

export type PaymentKind = "wage" | "advance" | "deduction" | "bonus";
export const PAYMENT_KINDS: PaymentKind[] = ["wage", "bonus", "advance", "deduction"];

export type Payment = {
  id: string;
  org_id: string;
  staff_id: string;
  bus_id: string | null;
  duty_day_id: string | null;
  pay_date: string;
  kind: PaymentKind;
  amount: number;
  note: string | null;
  entered_by: string | null;
  created_at: string;
};

/**
 * On/off switches, stored in organizations.settings.pay.
 * - crewTakesPay: the conductor writes the day's wages (taken from the
 *   collection) when closing the day. The owner can always write them too.
 * - staffSeePay:  crew see their own payments ("My pay").
 * - advances:     advances, advance recovery and bonuses are used.
 */
export type PaySettings = { crewTakesPay: boolean; staffSeePay: boolean; advances: boolean };
export const DEFAULT_PAY_SETTINGS: PaySettings = { crewTakesPay: false, staffSeePay: true, advances: true };

export function readPaySettings(settings: unknown): PaySettings {
  const pay = (settings as { pay?: Partial<PaySettings> } | null)?.pay ?? {};
  return {
    crewTakesPay: typeof pay.crewTakesPay === "boolean" ? pay.crewTakesPay : DEFAULT_PAY_SETTINGS.crewTakesPay,
    staffSeePay: typeof pay.staffSeePay === "boolean" ? pay.staffSeePay : DEFAULT_PAY_SETTINGS.staffSeePay,
    advances: typeof pay.advances === "boolean" ? pay.advances : DEFAULT_PAY_SETTINGS.advances,
  };
}

/** The wage for one day from the staff member's pay type. Rounded to whole rupees. */
export function suggestedPay(
  staff: { pay_type: PayType; pay_rate: number | string },
  day: { trips: number; income: number },
): number {
  const rate = Number(staff.pay_rate);
  switch (staff.pay_type) {
    case "daily":
      return Math.round(rate);
    case "per_trip":
      return Math.round(rate * day.trips);
    case "percent_of_income":
      return Math.round((day.income * rate) / 100);
    default:
      return 0;
  }
}

/** Wages and bonuses are a cost of the bus; advances are a loan paid back by recoveries. */
export type PaySummary = { wages: number; bonus: number; advances: number; recovered: number };

export function summarizePay(rows: Pick<Payment, "kind" | "amount">[]): PaySummary {
  const s: PaySummary = { wages: 0, bonus: 0, advances: 0, recovered: 0 };
  for (const r of rows) {
    const a = Number(r.amount);
    if (r.kind === "wage") s.wages += a;
    else if (r.kind === "bonus") s.bonus += a;
    else if (r.kind === "advance") s.advances += a;
    else s.recovered += a;
  }
  return s;
}

/** Advance still owed by the staff member (all time). */
export const advanceBalance = (s: PaySummary) => s.advances - s.recovered;

/** "2026-12" → first and last date of that month. */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff, type StaffContext } from "@/lib/auth";
import { addDays } from "@/lib/dates";
import { todayLK, TIME_ZONE } from "@/lib/format";
import type { DutyDay } from "@/lib/types";
import { cache } from "react";
import { readCrewSettings } from "@/lib/crew-settings";

export type TripStatus = "in_progress" | "completed" | "cancelled";
export type Direction = "up" | "down";

export type Trip = {
  id: string;
  duty_day_id: string;
  bus_id: string;
  route_id: string | null;
  trip_no: number;
  direction: Direction;
  start_time: string;
  end_time: string | null;
  status: TripStatus;
  cash_no_ticket: number;
  notes: string | null;
};

export type TicketEntry = {
  id: string;
  trip_id: string;
  fare_value: number;
  start_serial: number;
  end_serial: number;
  amount: number;
  created_at: string;
};

/**
 * Dates a crew member may still write to (same rule as public.duty_date_is_open):
 * today, and yesterday until 04:00 Sri Lanka time.
 */
export function openDutyDates(now = new Date()): string[] {
  const today = todayLK(now);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hour12: false }).format(now));
  return hour < 4 ? [today, addDays(today, -1)] : [today];
}

/** Trip income = Σ ticket amounts + cash taken without a ticket. */
export function tripIncome(trip: Pick<Trip, "cash_no_ticket">, entries: Pick<TicketEntry, "amount">[]) {
  return entries.reduce((s, e) => s + Number(e.amount), 0) + Number(trip.cash_no_ticket);
}

/**
 * Can this crew member write trips to this duty day right now? (UI mirror of public.can_conduct)
 * The conductor always; the driver too when the owner lets both enter everything.
 */
export function canConduct(me: StaffContext, duty: DutyDay, shared: boolean) {
  const onIt = duty.conductor_id === me.staffId || (shared && duty.driver_id === me.staffId);
  return onIt && duty.status !== "closed" && openDutyDates().includes(duty.duty_date);
}

/** The driver may add fuel only, unless both may enter everything. */
export const fuelOnlyFor = (me: StaffContext, duty: DutyDay, shared: boolean) =>
  !shared && duty.driver_id === me.staffId && duty.conductor_id !== me.staffId;

/** Is "both can enter everything" on for this business? (crew may read their organization) */
export const getCrewShared = cache(async (orgId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  return readCrewSettings(data?.settings).shared;
});

/** The logged-in crew member's duty days that are still open (RLS limits rows to their own). */
export async function getMyOpenDuties() {
  const [me] = await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase
    .from("duty_days")
    .select("*")
    .or(`driver_id.eq.${me.staffId},conductor_id.eq.${me.staffId}`)
    .in("duty_date", openDutyDates())
    .order("duty_date", { ascending: false });
  return { me, duties: (data ?? []) as DutyDay[] };
}

/** One duty day the crew member is on, or null. */
export async function getMyDuty(dutyId: string) {
  const [me] = await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase.from("duty_days").select("*").eq("id", dutyId).maybeSingle();
  const duty = data as DutyDay | null;
  if (!duty || (duty.conductor_id !== me.staffId && duty.driver_id !== me.staffId)) return { me, duty: null };
  return { me, duty };
}

/**
 * Last ticket number of each book on this bus before `before`, so the next trip
 * starts where the last one ended — even when another conductor worked that day.
 * Uses the admin client because those trips may belong to someone else's duty;
 * the caller must already have proven (via RLS) that they are on this bus's duty.
 */
export async function previousSerials(busId: string, before: string): Promise<Record<string, number>> {
  const admin = createAdminClient();
  const { data: trips } = await admin
    .from("trips")
    .select("id")
    .eq("bus_id", busId)
    .neq("status", "cancelled")
    .lt("start_time", before)
    .order("start_time", { ascending: false })
    .limit(30);
  const ids = (trips ?? []).map((t) => t.id as string);
  if (ids.length === 0) return {};
  const { data: entries } = await admin
    .from("trip_ticket_entries")
    .select("trip_id, fare_value, end_serial, created_at")
    .in("trip_id", ids)
    .order("created_at", { ascending: false });
  const result: Record<string, number> = {};
  for (const id of ids) {
    for (const e of (entries ?? []).filter((x) => x.trip_id === id)) {
      const fare = String(Number(e.fare_value));
      if (!(fare in result)) result[fare] = e.end_serial as number;
    }
  }
  return result;
}

/** Last night's odometer reading of this bus (to help with the morning reading). */
export async function lastOdometer(busId: string, beforeDate: string): Promise<number | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("duty_days")
    .select("end_odometer")
    .eq("bus_id", busId)
    .lt("duty_date", beforeDate)
    .not("end_odometer", "is", null)
    .order("duty_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.end_odometer as number | undefined) ?? null;
}

/** May this crew member add expenses to this duty day now? (UI mirror of public.can_add_expense) */
export function canAddExpense(me: StaffContext, duty: DutyDay) {
  return (
    (duty.conductor_id === me.staffId || duty.driver_id === me.staffId) &&
    duty.status !== "closed" &&
    openDutyDates().includes(duty.duty_date)
  );
}

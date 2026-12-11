"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canConduct, getCrewShared, getMyDuty, type Direction, type Trip } from "@/lib/crew";
import { FormError, optNumber, requiredNumber, toState, type ActionState } from "@/lib/form";
import { getPaySettings, writeCrewPay } from "@/lib/crew-pay";

/** The conductor's duty, only if they may still write to it. */
async function writableDuty(dutyId: string) {
  return (await writableDutyAndMe(dutyId)).duty;
}

async function writableDutyAndMe(dutyId: string) {
  const { me, duty } = await getMyDuty(dutyId);
  if (!duty || !canConduct(me, duty, await getCrewShared(duty.org_id))) throw new FormError("conductor.notAllowed");
  return { me, duty };
}

/** Morning: record the start odometer. */
export async function startDay(dutyId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await writableDuty(dutyId);
    const start_odometer = requiredNumber(fd, "start_odometer", { integer: true });
    const supabase = await createClient();
    const { error } = await supabase.from("duty_days").update({ start_odometer }).eq("id", dutyId);
    if (error) return { error: "errors.generic" };
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/c");
  return { ok: true };
}

/** One tap: start a trip in the given direction and open it. */
export async function startTrip(dutyId: string, direction: Direction): Promise<ActionState> {
  let tripId: string;
  try {
    const duty = await writableDuty(dutyId);
    if (direction !== "up" && direction !== "down") throw new FormError("errors.generic");
    const supabase = await createClient();
    const { count } = await supabase
      .from("trips")
      .select("id", { count: "exact", head: true })
      .eq("duty_day_id", duty.id)
      .eq("status", "in_progress");
    if (count) return { error: "conductor.alreadyRunning" };
    // trip_no, org, bus and route are filled in by the database trigger
    const { data, error } = await supabase
      .from("trips")
      .insert({ duty_day_id: duty.id, direction, org_id: duty.org_id, bus_id: duty.bus_id })
      .select("id")
      .single();
    if (error || !data) return { error: "errors.generic" };
    tripId = data.id;
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/c");
  redirect(`/c/trip/${tripId}`);
}

/** Night: record the end odometer and close the day. */
export async function closeDay(dutyId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { me, duty } = await writableDutyAndMe(dutyId);
    const end_odometer = requiredNumber(fd, "end_odometer", { integer: true });
    if (duty.start_odometer !== null && end_odometer < duty.start_odometer) return { error: "conductor.odoTooLow" };
    if (duty.start_odometer !== null && end_odometer - duty.start_odometer > 1500) return { error: "conductor.odoTooHigh" };
    const supabase = await createClient();
    const { count } = await supabase
      .from("trips")
      .select("id", { count: "exact", head: true })
      .eq("duty_day_id", duty.id)
      .eq("status", "in_progress");
    if (count) return { error: "conductor.finishTripFirst" };
    // Wages taken from the collection (only when the owner switched this on)
    if ((await getPaySettings(duty.org_id)).crewTakesPay) {
      const amounts = [duty.conductor_id, duty.driver_id]
        .filter((id): id is string => Boolean(id))
        .map((staffId) => ({ staffId, amount: optNumber(fd, `pay_${staffId}`) ?? 0 }));
      try {
        await writeCrewPay(me, duty, amounts);
      } catch {
        return { error: "errors.generic" };
      }
    }
    const { error } = await supabase.from("duty_days").update({ end_odometer, status: "closed" }).eq("id", dutyId);
    if (error) return { error: "errors.generic" };
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/c");
  return { ok: true };
}

/**
 * "Now" for a trip end. start_time comes from the database clock (in
 * microseconds); if this server's clock is a little behind, plain now() could
 * be earlier than the start and break the end_time >= start_time rule. The +1
 * covers the microseconds JavaScript drops when it reads start_time.
 */
function endTimeFor(trip: Pick<Trip, "start_time">) {
  return new Date(Math.max(Date.now(), Date.parse(trip.start_time) + 1)).toISOString();
}

export type TicketRowInput = { fare: number; start: string; end: string };
export type TripInput = { rows: TicketRowInput[]; cash: string; notes: string };

const toInt = (v: string) => {
  const s = v.replace(/[,\s]/g, "");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isInteger(n) || n < 0) throw new FormError("errors.invalidNumber");
  return n;
};

/** Save ticket numbers / cash / note; with `finish`, also end the trip. */
export async function saveTrip(tripId: string, input: TripInput, finish: boolean): Promise<ActionState> {
  const supabase = await createClient();
  try {
    const { data } = await supabase.from("trips").select("*").eq("id", tripId).maybeSingle();
    const trip = data as Trip | null;
    if (!trip || trip.status === "cancelled") throw new FormError("conductor.notAllowed");
    await writableDuty(trip.duty_day_id);

    const rows: { fare_value: number; start_serial: number; end_serial: number }[] = [];
    for (const r of input.rows ?? []) {
      const fare = Number(r.fare);
      if (!(fare > 0)) continue;
      const start = toInt(String(r.start ?? ""));
      const end = toInt(String(r.end ?? ""));
      if (start === null && end === null) continue;
      if (start === null) return { error: "trip.startMissing", vars: { fare } };
      // A book that was not used on this trip: "now" number = start number
      const endSerial = end ?? start;
      if (endSerial < start) return { error: "trip.endBeforeStart", vars: { fare } };
      if (endSerial - start > 2000) return { error: "trip.tooMany", vars: { fare } };
      rows.push({ fare_value: fare, start_serial: start, end_serial: endSerial });
    }
    const cashText = String(input.cash ?? "").replace(/[,\s]/g, "");
    const cash = cashText ? Number(cashText) : 0;
    if (!Number.isFinite(cash) || cash < 0) throw new FormError("errors.invalidNumber");

    const patch: Record<string, unknown> = { cash_no_ticket: cash, notes: String(input.notes ?? "").trim() || null };
    if (finish && trip.status === "in_progress") {
      patch.status = "completed";
      patch.end_time = endTimeFor(trip);
    }
    const { error: tripErr } = await supabase.from("trips").update(patch).eq("id", tripId);
    if (tripErr) return { error: "errors.generic" };

    // Replace this trip's ticket rows. created_at keeps the order of books,
    // so the next trip continues from the LAST book of each value.
    const { error: delErr } = await supabase.from("trip_ticket_entries").delete().eq("trip_id", tripId);
    if (delErr) return { error: "errors.generic" };
    if (rows.length) {
      const base = Date.now();
      const { error: insErr } = await supabase.from("trip_ticket_entries").insert(
        rows.map((r, i) => ({ ...r, trip_id: tripId, created_at: new Date(base + i).toISOString() })),
      );
      if (insErr) return { error: "errors.generic" };
    }
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/c");
  revalidatePath(`/c/trip/${tripId}`);
  if (finish) redirect("/c");
  return { ok: true, message: "trip.saved" };
}

/** A trip started by mistake. */
export async function cancelTrip(tripId: string): Promise<ActionState> {
  const supabase = await createClient();
  try {
    const { data } = await supabase.from("trips").select("*").eq("id", tripId).maybeSingle();
    const trip = data as Trip | null;
    if (!trip || trip.status !== "in_progress") throw new FormError("conductor.notAllowed");
    await writableDuty(trip.duty_day_id);
    const { error } = await supabase
      .from("trips")
      .update({ status: "cancelled", end_time: endTimeFor(trip) })
      .eq("id", tripId);
    if (error) return { error: "errors.generic" };
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/c");
  redirect("/c");
}

"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { optText, type ActionState } from "@/lib/form";
import { addDays, isIsoDate } from "@/lib/dates";
import type { DutyDay, Staff } from "@/lib/types";

/** Save the crew and route of one bus for one date. */
export async function saveDuty(busId: string, date: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  if (!isIsoDate(date)) return { error: "errors.invalidDate" };
  const route_id = optText(fd, "route_id");
  const driver_id = optText(fd, "driver_id");
  const conductor_id = optText(fd, "conductor_id");
  const supabase = await createClient();

  const { data: sameDay } = await supabase
    .from("duty_days")
    .select("id, bus_id, driver_id, conductor_id")
    .eq("org_id", owner.orgId)
    .eq("duty_date", date);
  const others = ((sameDay ?? []) as DutyDay[]).filter((d) => d.bus_id !== busId);
  if (conductor_id && others.some((d) => d.conductor_id === conductor_id)) return { error: "duty.busyConductor" };
  if (driver_id && others.some((d) => d.driver_id === driver_id)) return { error: "duty.busyDriver" };

  const existing = ((sameDay ?? []) as DutyDay[]).find((d) => d.bus_id === busId);
  let error;
  if (existing) {
    if (!driver_id && !conductor_id) {
      // Nobody assigned: remove the duty if nothing was entered on it yet
      const { count } = await supabase.from("trips").select("id", { count: "exact", head: true }).eq("duty_day_id", existing.id);
      if (!count) {
        ({ error } = await supabase.from("duty_days").delete().eq("id", existing.id));
        revalidatePath("/owner/duty");
        return error ? { error: "errors.generic" } : { ok: true, message: "duty.saved" };
      }
    }
    ({ error } = await supabase.from("duty_days").update({ route_id, driver_id, conductor_id }).eq("id", existing.id));
  } else if (driver_id || conductor_id) {
    ({ error } = await supabase
      .from("duty_days")
      .insert({ org_id: owner.orgId, bus_id: busId, duty_date: date, route_id, driver_id, conductor_id }));
  }
  if (error) return { error: "errors.generic" };
  revalidatePath("/owner/duty");
  return { ok: true, message: "duty.saved" };
}

/** Fill empty buses for `date` from the previous day, or from each staff member's usual bus. */
export async function copyPreviousDay(date: string): Promise<ActionState> {
  const owner = await requireOwner();
  if (!isIsoDate(date)) return { error: "errors.invalidDate" };
  const supabase = await createClient();
  const prev = addDays(date, -1);

  const [{ data: buses }, { data: duties }, { data: staffRows }] = await Promise.all([
    supabase.from("buses").select("id, default_route_id").eq("org_id", owner.orgId).eq("active", true),
    supabase.from("duty_days").select("*").eq("org_id", owner.orgId).in("duty_date", [prev, date]),
    supabase.from("staff").select("*").eq("org_id", owner.orgId).eq("active", true),
  ]);
  const all = (duties ?? []) as DutyDay[];
  const staff = (staffRows ?? []) as Staff[];
  const activeIds = new Set(staff.map((s) => s.id));
  const today = all.filter((d) => d.duty_date === date);
  const busy = new Set(today.flatMap((d) => [d.driver_id, d.conductor_id]).filter(Boolean) as string[]);
  const pick = (id: string | null | undefined) => (id && activeIds.has(id) && !busy.has(id) ? id : null);

  const rows = [];
  for (const bus of (buses ?? []) as { id: string; default_route_id: string | null }[]) {
    if (today.some((d) => d.bus_id === bus.id)) continue;
    const y = all.find((d) => d.duty_date === prev && d.bus_id === bus.id);
    const driver_id = pick(y?.driver_id ?? staff.find((s) => s.role === "driver" && s.default_bus_id === bus.id)?.id);
    const conductor_id = pick(
      y?.conductor_id ?? staff.find((s) => s.role === "conductor" && s.default_bus_id === bus.id)?.id,
    );
    if (!driver_id && !conductor_id) continue;
    [driver_id, conductor_id].forEach((id) => id && busy.add(id));
    rows.push({
      org_id: owner.orgId,
      bus_id: bus.id,
      duty_date: date,
      route_id: y?.route_id ?? bus.default_route_id,
      driver_id,
      conductor_id,
    });
  }
  if (rows.length === 0) return { message: "duty.nothingToCopy" };
  const { error } = await supabase.from("duty_days").insert(rows);
  if (error) return { error: "errors.generic" };
  revalidatePath("/owner/duty");
  return { ok: true, message: "duty.copied", vars: { n: rows.length } };
}

/** Owner re-opens a closed day (e.g. closed by mistake) so the crew can enter data again. */
export async function reopenDuty(dutyId: string): Promise<ActionState> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("duty_days")
    .update({ status: "active", end_odometer: null, closed_at: null })
    .eq("id", dutyId)
    .eq("org_id", owner.orgId)
    .eq("status", "closed")
    .select("id");
  if (error || !data?.length) return { error: "errors.generic" };
  revalidatePath("/owner/duty");
  revalidatePath("/c");
  return { ok: true, message: "duty.reopened" };
}

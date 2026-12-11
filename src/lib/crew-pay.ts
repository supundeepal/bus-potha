import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readPaySettings, type PaySettings } from "@/lib/pay";
import type { StaffContext } from "@/lib/auth";
import type { DutyDay } from "@/lib/types";

/** The business's pay switches (crew may read their own organization). */
export async function getPaySettings(orgId: string): Promise<PaySettings> {
  const supabase = await createClient();
  const { data } = await supabase.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  return readPaySettings(data?.settings);
}

/**
 * The crew member closing the day writes the wages taken from the collection.
 * Staff may not write payments themselves (RLS), so this uses the admin client;
 * the caller must already have checked canConduct(me, duty, shared) and the switch.
 * Closing again (after the owner re-opens the day) replaces what either crew
 * member wrote before; payments written by the owner are never touched.
 */
export async function writeCrewPay(me: StaffContext, duty: DutyDay, amounts: { staffId: string; amount: number }[]) {
  const crew = [duty.conductor_id, duty.driver_id].filter(Boolean);
  const rows = amounts
    .filter((a) => a.amount > 0 && crew.includes(a.staffId))
    .map((a) => ({
      org_id: duty.org_id,
      staff_id: a.staffId,
      bus_id: duty.bus_id,
      duty_day_id: duty.id,
      pay_date: duty.duty_date,
      kind: "wage" as const,
      amount: a.amount,
      entered_by: me.userId,
    }));
  const admin = createAdminClient();
  const { data: crewUsers } = await admin.from("staff").select("user_id").in("id", crew as string[]);
  const writers = [me.userId, ...(crewUsers ?? []).map((u) => u.user_id as string | null)].filter((u): u is string => Boolean(u));
  const { error: delError } = await admin
    .from("staff_payments")
    .delete()
    .eq("duty_day_id", duty.id)
    .eq("kind", "wage")
    .in("entered_by", writers);
  if (delError) throw delError;
  if (rows.length) {
    const { error } = await admin.from("staff_payments").insert(rows);
    if (error) throw error;
  }
}

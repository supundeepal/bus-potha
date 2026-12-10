import "server-only";
import { createClient } from "@/lib/supabase/server";
import { readPaySettings } from "@/lib/pay";

/** Staff, buses and switches the payment form needs. */
export async function payFormOptions(orgId: string, includeStaffId?: string) {
  const supabase = await createClient();
  const [{ data: staff }, { data: buses }, { data: org }] = await Promise.all([
    supabase.from("staff").select("id, full_name, default_bus_id, active").eq("org_id", orgId).order("full_name"),
    supabase.from("buses").select("id, reg_no, nickname").eq("org_id", orgId).eq("active", true).order("reg_no"),
    supabase.from("organizations").select("settings").eq("id", orgId).single(),
  ]);
  return {
    staff: (staff ?? [])
      .filter((s) => s.active || s.id === includeStaffId)
      .map((s) => ({ id: s.id as string, name: s.full_name as string, defaultBusId: s.default_bus_id as string | null })),
    buses: (buses ?? []).map((b) => ({ id: b.id as string, label: b.nickname ? `${b.reg_no} · ${b.nickname}` : (b.reg_no as string) })),
    settings: readPaySettings(org?.settings),
  };
}

"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { checkbox, requiredNumber, requiredText, toState, type ActionState } from "@/lib/form";
import type { PaySettings } from "@/lib/pay";
import type { CrewSettings } from "@/lib/crew-settings";

export async function saveBusinessName(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  let name;
  try {
    name = requiredText(fd, "name");
  } catch (e) {
    return toState(e);
  }
  const supabase = await createClient();
  const { error } = await supabase.from("organizations").update({ name }).eq("id", owner.orgId);
  if (error) return { error: "errors.generic" };
  revalidatePath("/owner", "layout");
  return { ok: true, message: "duty.saved" };
}

export async function addFare(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  let amount;
  try {
    amount = requiredNumber(fd, "amount", { min: 1 });
  } catch (e) {
    return toState(e);
  }
  const supabase = await createClient();
  // Re-activate if it existed before, otherwise insert
  const { error } = await supabase
    .from("fare_values")
    .upsert({ org_id: owner.orgId, amount, active: true, sort_order: Math.round(amount) }, { onConflict: "org_id,amount" });
  if (error) return { error: "errors.generic" };
  revalidatePath("/owner/settings");
  return { ok: true };
}

export async function removeFare(id: string) {
  const owner = await requireOwner();
  const supabase = await createClient();
  await supabase.from("fare_values").update({ active: false }).eq("id", id).eq("org_id", owner.orgId);
  revalidatePath("/owner/settings");
}

/** The pay on/off switches, kept in organizations.settings.pay. */
export async function savePaySettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data } = await supabase.from("organizations").select("settings").eq("id", owner.orgId).single();
  const pay: PaySettings = {
    crewTakesPay: checkbox(fd, "crewTakesPay"),
    staffSeePay: checkbox(fd, "staffSeePay"),
    advances: checkbox(fd, "advances"),
  };
  const settings = { ...((data?.settings as object | null) ?? {}), pay };
  const { error } = await supabase.from("organizations").update({ settings }).eq("id", owner.orgId);
  if (error) return { error: "errors.generic" };
  revalidatePath("/owner", "layout");
  revalidatePath("/c", "layout");
  return { ok: true, message: "pay.saved" };
}

/** "Both can enter everything" (organizations.settings.crew.shared). */
export async function saveCrewSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data } = await supabase.from("organizations").select("settings").eq("id", owner.orgId).single();
  const crew: CrewSettings = { shared: checkbox(fd, "shared") };
  const settings = { ...((data?.settings as object | null) ?? {}), crew };
  const { error } = await supabase.from("organizations").update({ settings }).eq("id", owner.orgId);
  if (error) return { error: "errors.generic" };
  revalidatePath("/owner", "layout");
  revalidatePath("/c", "layout");
  return { ok: true, message: "pay.saved" };
}

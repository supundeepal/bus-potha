"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { requiredNumber, requiredText, toState, type ActionState } from "@/lib/form";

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

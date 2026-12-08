"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { checkbox, isUniqueViolation, optDate, optNumber, optText, requiredText, toState, type ActionState } from "@/lib/form";

export async function saveBus(id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  let row;
  try {
    row = {
      reg_no: requiredText(fd, "reg_no"),
      nickname: optText(fd, "nickname"),
      default_route_id: optText(fd, "default_route_id"),
      seats: optNumber(fd, "seats", { min: 1, integer: true }),
      permit_no: optText(fd, "permit_no"),
      permit_expiry: optDate(fd, "permit_expiry"),
      insurance_expiry: optDate(fd, "insurance_expiry"),
      revenue_licence_expiry: optDate(fd, "revenue_licence_expiry"),
      emission_test_expiry: optDate(fd, "emission_test_expiry"),
      fitness_cert_expiry: optDate(fd, "fitness_cert_expiry"),
      active: id ? checkbox(fd, "active") : true,
    };
  } catch (e) {
    return toState(e);
  }

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("buses").update(row).eq("id", id)
    : await supabase.from("buses").insert({ ...row, org_id: owner.orgId });
  if (isUniqueViolation(error)) return { error: "bus.duplicate" };
  if (error) return { error: "errors.generic" };

  revalidatePath("/owner/buses");
  redirect("/owner/buses");
}

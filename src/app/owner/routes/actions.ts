"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { checkbox, isUniqueViolation, optText, requiredNumber, requiredText, toState, type ActionState } from "@/lib/form";

export async function saveRoute(id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  let row;
  try {
    const start_point = requiredText(fd, "start_point");
    const end_point = requiredText(fd, "end_point");
    row = {
      route_no: optText(fd, "route_no"),
      start_point,
      end_point,
      name: optText(fd, "name") ?? `${start_point} - ${end_point}`,
      distance_km: requiredNumber(fd, "distance_km", { min: 0.1 }),
      active: id ? checkbox(fd, "active") : true,
    };
  } catch (e) {
    return toState(e);
  }

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("routes").update(row).eq("id", id)
    : await supabase.from("routes").insert({ ...row, org_id: owner.orgId });
  if (isUniqueViolation(error)) return { error: "route.duplicate" };
  if (error) return { error: "errors.generic" };

  revalidatePath("/owner/routes");
  redirect("/owner/routes");
}

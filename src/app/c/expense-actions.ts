"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canAddExpense, fuelOnlyFor, getCrewShared, getMyDuty } from "@/lib/crew";
import { deleteReceipt, parseExpense, type Expense } from "@/lib/expenses";
import { FormError, toState, type ActionState } from "@/lib/form";

/** Crew add / edit an expense for their duty day (driver: fuel only unless both may enter everything). */
export async function saveCrewExpense(
  dutyId: string,
  expenseId: string | null,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    const { me, duty } = await getMyDuty(dutyId);
    if (!duty || !canAddExpense(me, duty)) throw new FormError("expense.notAllowed");
    const { row, receipt } = parseExpense(fd, duty.org_id);
    if (fuelOnlyFor(me, duty, await getCrewShared(duty.org_id)) && row.category !== "fuel") throw new FormError("expense.driverFuelOnly");
    const supabase = await createClient();

    if (expenseId) {
      const { data } = await supabase.from("expenses").select("*").eq("id", expenseId).maybeSingle();
      const old = data as Expense | null;
      if (!old || old.bus_id !== duty.bus_id || old.expense_date !== duty.duty_date) throw new FormError("expense.notAllowed");
      const patch = receipt === undefined ? row : { ...row, receipt_path: receipt };
      const { data: updated, error } = await supabase.from("expenses").update(patch).eq("id", expenseId).select("id");
      if (error || !updated?.length) throw new FormError("expense.notAllowed");
      if (receipt !== undefined && old.receipt_path !== receipt) await deleteReceipt(old.receipt_path);
    } else {
      const { error } = await supabase.from("expenses").insert({
        ...row,
        org_id: duty.org_id,
        bus_id: duty.bus_id,
        expense_date: duty.duty_date,
        receipt_path: receipt ?? null,
      });
      if (error) throw new FormError(error.code === "42501" ? "expense.notAllowed" : "errors.generic");
    }
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/c");
  redirect("/c");
}

export async function deleteCrewExpense(expenseId: string): Promise<ActionState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("expenses").delete().eq("id", expenseId).select("receipt_path");
  if (error || !data?.length) return { error: "expense.notAllowed" };
  await deleteReceipt(data[0].receipt_path as string | null);
  revalidatePath("/c");
  redirect("/c");
}

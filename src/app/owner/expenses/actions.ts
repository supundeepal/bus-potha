"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { deleteReceipt, parseExpense, type Expense } from "@/lib/expenses";
import { FormError, optDate, requiredText, toState, type ActionState } from "@/lib/form";

/** Owner adds / edits any expense of their business (any bus, any date). */
export async function saveOwnerExpense(expenseId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  let date: string;
  try {
    const bus_id = requiredText(fd, "bus_id");
    const d = optDate(fd, "expense_date");
    if (!d) throw new FormError("errors.required");
    date = d;
    const { row, receipt } = parseExpense(fd, owner.orgId);
    const supabase = await createClient();
    const { data: bus } = await supabase.from("buses").select("id").eq("id", bus_id).eq("org_id", owner.orgId).maybeSingle();
    if (!bus) throw new FormError("errors.generic");
    const values = { ...row, bus_id, expense_date: date };

    if (expenseId) {
      const { data } = await supabase.from("expenses").select("*").eq("id", expenseId).eq("org_id", owner.orgId).maybeSingle();
      const old = data as Expense | null;
      if (!old) throw new FormError("errors.generic");
      const { error } = await supabase
        .from("expenses")
        .update(receipt === undefined ? values : { ...values, receipt_path: receipt })
        .eq("id", expenseId);
      if (error) throw new FormError("errors.generic");
      if (receipt !== undefined && old.receipt_path !== receipt) await deleteReceipt(old.receipt_path);
    } else {
      const { error } = await supabase
        .from("expenses")
        .insert({ ...values, org_id: owner.orgId, receipt_path: receipt ?? null });
      if (error) throw new FormError("errors.generic");
    }
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/owner/expenses");
  redirect(`/owner/expenses?date=${date}`);
}

export async function deleteOwnerExpense(expenseId: string): Promise<ActionState> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", expenseId)
    .eq("org_id", owner.orgId)
    .select("receipt_path, expense_date");
  if (error || !data?.length) return { error: "errors.generic" };
  await deleteReceipt(data[0].receipt_path as string | null);
  revalidatePath("/owner/expenses");
  redirect(`/owner/expenses?date=${data[0].expense_date}`);
}

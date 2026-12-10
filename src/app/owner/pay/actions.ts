"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FormError, optDate, optText, requiredNumber, requiredText, toState, type ActionState } from "@/lib/form";
import { todayLK } from "@/lib/format";
import { PAYMENT_KINDS, type PaymentKind } from "@/lib/pay";
import type { DutyDay } from "@/lib/types";

function revalidatePay() {
  revalidatePath("/owner", "layout");
  revalidatePath("/c", "layout");
}

/** Owner adds / edits any payment of their business. */
export async function savePayment(paymentId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  let pay_date: string;
  try {
    const staff_id = requiredText(fd, "staff_id");
    const kind = requiredText(fd, "kind") as PaymentKind;
    if (!PAYMENT_KINDS.includes(kind)) throw new FormError("errors.generic");
    const amount = requiredNumber(fd, "amount", { min: 1 });
    pay_date = optDate(fd, "pay_date") ?? todayLK();
    const bus_id = optText(fd, "bus_id");
    const note = optText(fd, "note");

    const supabase = await createClient();
    const [{ data: staff }, { data: bus }] = await Promise.all([
      supabase.from("staff").select("id").eq("id", staff_id).eq("org_id", owner.orgId).maybeSingle(),
      bus_id ? supabase.from("buses").select("id").eq("id", bus_id).eq("org_id", owner.orgId).maybeSingle() : Promise.resolve({ data: true }),
    ]);
    if (!staff) throw new FormError("pay.badStaff");
    if (!bus) throw new FormError("errors.generic");
    const values = { staff_id, kind, amount, pay_date, bus_id, note };

    const { error } = paymentId
      ? await supabase.from("staff_payments").update(values).eq("id", paymentId).eq("org_id", owner.orgId)
      : await supabase.from("staff_payments").insert({ ...values, org_id: owner.orgId });
    if (error) throw new FormError("errors.generic");
  } catch (e) {
    return toState(e);
  }
  revalidatePay();
  redirect(`/owner/pay?m=${pay_date.slice(0, 7)}`);
}

export async function deletePayment(paymentId: string): Promise<ActionState> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_payments")
    .delete()
    .eq("id", paymentId)
    .eq("org_id", owner.orgId)
    .select("pay_date");
  if (error || !data?.length) return { error: "errors.generic" };
  revalidatePay();
  redirect(`/owner/pay?m=${String(data[0].pay_date).slice(0, 7)}`);
}

/** "Paid ✓" on the day page: the wage of one crew member for one duty day. */
export async function payDayWage(dutyId: string, staffId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  try {
    const amount = requiredNumber(fd, "amount", { min: 1 });
    const supabase = await createClient();
    const { data } = await supabase.from("duty_days").select("*").eq("id", dutyId).eq("org_id", owner.orgId).maybeSingle();
    const duty = data as DutyDay | null;
    if (!duty || (duty.conductor_id !== staffId && duty.driver_id !== staffId)) throw new FormError("errors.generic");
    const { error } = await supabase.from("staff_payments").insert({
      org_id: owner.orgId,
      staff_id: staffId,
      bus_id: duty.bus_id,
      duty_day_id: duty.id,
      pay_date: duty.duty_date,
      kind: "wage",
      amount,
    });
    if (error) throw new FormError("errors.generic");
  } catch (e) {
    return toState(e);
  }
  revalidatePay();
  return { ok: true };
}

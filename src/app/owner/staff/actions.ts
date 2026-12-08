"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { checkbox, FormError, optDate, optNumber, optText, requiredText, toState, type ActionState } from "@/lib/form";
import { normalizeLkMobile } from "@/lib/phone";
import { changeStaffLoginPhone, createStaffLogin, deleteNewLogin, resetStaffPin } from "@/lib/staff-login";
import type { PayType, Staff, StaffRole } from "@/lib/types";

const PAY_TYPES: PayType[] = ["daily", "per_trip", "percent_of_income", "none"];

function readStaff(fd: FormData) {
  const role = requiredText(fd, "role") as StaffRole;
  if (role !== "driver" && role !== "conductor") throw new FormError("errors.required");
  const payType = (optText(fd, "pay_type") ?? "daily") as PayType;
  if (!PAY_TYPES.includes(payType)) throw new FormError("errors.generic");
  const phoneRaw = optText(fd, "phone");
  const phone = phoneRaw ? normalizeLkMobile(phoneRaw) : null;
  if (phoneRaw && !phone) throw new FormError("auth.errors.invalidPhone");
  return {
    full_name: requiredText(fd, "full_name"),
    role,
    phone,
    nic: optText(fd, "nic")?.toUpperCase() ?? null,
    pay_type: payType,
    pay_rate: optNumber(fd, "pay_rate") ?? 0,
    default_bus_id: optText(fd, "default_bus_id"),
    driving_licence_expiry: optDate(fd, "driving_licence_expiry"),
  };
}

async function phoneInUse(orgId: string, phone: string | null, exceptId: string | null) {
  if (!phone) return false;
  const supabase = await createClient();
  let q = supabase.from("staff").select("id").eq("org_id", orgId).eq("phone", phone).eq("active", true);
  if (exceptId) q = q.neq("id", exceptId);
  const { data } = await q.limit(1);
  return (data?.length ?? 0) > 0;
}

export async function saveStaff(id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const owner = await requireOwner();
  let row;
  try {
    row = readStaff(fd);
  } catch (e) {
    return toState(e);
  }
  if (await phoneInUse(owner.orgId, row.phone, id)) return { error: "staff.phoneInUse" };
  const supabase = await createClient();

  if (!id) {
    // ---- New staff member (optionally with a login) ----
    let login: { userId: string; pin: string } | null = null;
    if (checkbox(fd, "create_login")) {
      if (!row.phone) return { error: "staff.phoneNeeded" };
      const res = await createStaffLogin(row.phone, row.full_name, owner.orgId);
      if ("error" in res) return { error: res.error };
      login = res;
    }
    const { error } = await supabase.from("staff").insert({ ...row, org_id: owner.orgId, user_id: login?.userId ?? null });
    if (error) {
      if (login) await deleteNewLogin(login.userId);
      return { error: "errors.generic" };
    }
    revalidatePath("/owner/staff");
    if (login) return { ok: true, pin: { name: row.full_name, phone: row.phone!, pin: login.pin } };
    redirect("/owner/staff");
  }

  // ---- Edit ----
  const { data: current } = await supabase.from("staff").select("*").eq("id", id).eq("org_id", owner.orgId).maybeSingle();
  if (!current) return { error: "errors.generic" };
  const staff = current as Staff;
  if (staff.user_id && row.phone !== staff.phone) {
    if (!row.phone) return { error: "staff.phoneNeeded" };
    const err = await changeStaffLoginPhone(staff.user_id, owner.orgId, row.phone);
    if (err) return { error: err };
  }
  const { error } = await supabase.from("staff").update(row).eq("id", id);
  if (error) return { error: "errors.generic" };
  revalidatePath("/owner/staff");
  redirect("/owner/staff");
}

/** Create a login for existing staff, or give a new PIN to one who has a login. */
export async function issuePin(staffId: string): Promise<ActionState> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data } = await supabase.from("staff").select("*").eq("id", staffId).eq("org_id", owner.orgId).maybeSingle();
  if (!data) return { error: "errors.generic" };
  const staff = data as Staff;
  if (!staff.phone) return { error: "staff.phoneNeeded" };

  if (staff.user_id) {
    const res = await resetStaffPin(staff.user_id, owner.orgId);
    if ("error" in res) return { error: res.error };
    return { ok: true, pin: { name: staff.full_name, phone: staff.phone, pin: res.pin } };
  }
  const res = await createStaffLogin(staff.phone, staff.full_name, owner.orgId);
  if ("error" in res) return { error: res.error };
  const { error } = await supabase.from("staff").update({ user_id: res.userId }).eq("id", staffId);
  if (error) return { error: "errors.generic" };
  revalidatePath("/owner/staff");
  return { ok: true, pin: { name: staff.full_name, phone: staff.phone, pin: res.pin } };
}

export async function setStaffActive(staffId: string, active: boolean) {
  const owner = await requireOwner();
  const supabase = await createClient();
  if (active) {
    const { data } = await supabase.from("staff").select("phone").eq("id", staffId).eq("org_id", owner.orgId).maybeSingle();
    if (data && (await phoneInUse(owner.orgId, data.phone, staffId))) return;
  }
  await supabase.from("staff").update({ active }).eq("id", staffId).eq("org_id", owner.orgId);
  revalidatePath("/owner/staff");
  redirect("/owner/staff");
}

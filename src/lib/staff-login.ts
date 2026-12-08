import "server-only";
import { randomInt } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { staffEmail } from "@/lib/phone";
import type { MessageKey } from "@/i18n/translate";

/** Random 6-digit PIN, avoiding obvious ones like 111111 or 123456. */
export function generatePin(): string {
  for (;;) {
    const pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const d = pin.split("").map(Number);
    const same = d.every((x) => x === d[0]);
    const up = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
    const down = d.every((x, i) => i === 0 || x === d[i - 1] - 1);
    if (!same && !up && !down) return pin;
  }
}

async function findAuthUserByEmail(email: string): Promise<string | null> {
  const admin = createAdminClient();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return null;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

/** Is this login used by staff of any OTHER organization? */
async function usedByOtherOrg(userId: string, orgId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin.from("staff").select("org_id").eq("user_id", userId).neq("org_id", orgId).limit(1);
  return (data?.length ?? 0) > 0;
}

/**
 * Creates (or safely re-uses) the auth account for a staff member's phone.
 * Returns the auth user id and the new PIN, or an error message key.
 */
export async function createStaffLogin(
  phone: string,
  fullName: string,
  orgId: string,
): Promise<{ userId: string; pin: string } | { error: MessageKey }> {
  const admin = createAdminClient();
  const email = staffEmail(phone);
  const pin = generatePin();

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: pin,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone },
  });
  if (!error && data.user) return { userId: data.user.id, pin };

  // The phone already has a login. Re-use it only if no other business uses it.
  const existing = await findAuthUserByEmail(email);
  if (!existing) return { error: "errors.generic" };
  if (await usedByOtherOrg(existing, orgId)) return { error: "staff.phoneTaken" };
  const { error: updError } = await admin.auth.admin.updateUserById(existing, {
    password: pin,
    user_metadata: { full_name: fullName, phone },
  });
  if (updError) return { error: "errors.generic" };
  return { userId: existing, pin };
}

/** New PIN for an existing login. Refused if the login is shared with another business. */
export async function resetStaffPin(userId: string, orgId: string): Promise<{ pin: string } | { error: MessageKey }> {
  if (await usedByOtherOrg(userId, orgId)) return { error: "staff.phoneTaken" };
  const pin = generatePin();
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password: pin });
  return error ? { error: "errors.generic" } : { pin };
}

/** Phone number changed: move the login to the new number. */
export async function changeStaffLoginPhone(userId: string, orgId: string, phone: string): Promise<MessageKey | null> {
  if (await usedByOtherOrg(userId, orgId)) return "staff.phoneTaken";
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, {
    email: staffEmail(phone),
    email_confirm: true,
  });
  if (error) return error.message.toLowerCase().includes("already") ? "staff.phoneTaken" : "errors.generic";
  return null;
}

/** Undo a login created moments ago when saving the staff row failed. */
export async function deleteNewLogin(userId: string) {
  await createAdminClient().auth.admin.deleteUser(userId);
}

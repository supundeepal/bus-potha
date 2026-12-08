"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { normalizeLkMobile, PIN_PATTERN, staffEmail } from "@/lib/phone";
import type { MessageKey } from "@/i18n/translate";

export type FormState = { error?: MessageKey; values?: Record<string, string> } | undefined;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function authError(message: string, status?: number): MessageKey {
  const m = message.toLowerCase();
  if (status === 429 || m.includes("rate limit")) return "auth.errors.tooMany";
  if (m.includes("invalid login") || m.includes("invalid credentials")) return "auth.errors.invalidLogin";
  if (m.includes("already registered") || m.includes("already been registered")) return "auth.errors.emailTaken";
  if (m.includes("password")) return "auth.errors.shortPassword";
  if (m.includes("email")) return "auth.errors.invalidEmail";
  return "auth.errors.generic";
}

/** Owner: email + password */
export async function loginOwner(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const values = { email };
  if (!email || !password) return { error: "auth.errors.missingFields", values };
  if (!EMAIL_RE.test(email)) return { error: "auth.errors.invalidEmail", values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: authError(error.message, error.status), values };
  redirect("/start");
}

/** Conductor / driver: phone + 6-digit PIN */
export async function loginStaff(_prev: FormState, fd: FormData): Promise<FormState> {
  const phoneRaw = str(fd, "phone");
  const pin = str(fd, "pin");
  const values = { phone: phoneRaw };
  const phone = normalizeLkMobile(phoneRaw);
  if (!phone) return { error: "auth.errors.invalidPhone", values };
  if (!PIN_PATTERN.test(pin)) return { error: "auth.errors.invalidPin", values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: staffEmail(phone), password: pin });
  if (error) return { error: authError(error.message, error.status), values };
  redirect("/start");
}

/** New owner: account + organization in one go */
export async function signupOwner(_prev: FormState, fd: FormData): Promise<FormState> {
  const fullName = str(fd, "full_name");
  const orgName = str(fd, "org_name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const phoneRaw = str(fd, "phone");
  const values = { full_name: fullName, org_name: orgName, email, phone: phoneRaw };

  if (!fullName || !orgName || !email || !password) return { error: "auth.errors.missingFields", values };
  if (!EMAIL_RE.test(email)) return { error: "auth.errors.invalidEmail", values };
  if (password.length < 8) return { error: "auth.errors.shortPassword", values };
  const phone = phoneRaw ? normalizeLkMobile(phoneRaw) : null;
  if (phoneRaw && !phone) return { error: "auth.errors.invalidPhone", values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, phone } },
  });
  if (error) return { error: authError(error.message, error.status), values };
  // Supabase returns a user with no identities when the email already exists
  if (data.user && data.user.identities?.length === 0) return { error: "auth.errors.emailTaken", values };
  if (!data.session) return { error: "auth.errors.confirmEmailOn", values };

  const { error: orgError } = await supabase.rpc("create_organization", { p_name: orgName, p_phone: phone });
  if (orgError) return { error: "auth.errors.generic", values };
  redirect("/owner");
}

/** Logged-in user without an organization (e.g. signup was interrupted) */
export async function createOrganization(_prev: FormState, fd: FormData): Promise<FormState> {
  const orgName = str(fd, "org_name");
  if (!orgName) return { error: "auth.errors.missingFields", values: { org_name: orgName } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_organization", { p_name: orgName });
  if (error) return { error: "auth.errors.generic", values: { org_name: orgName } };
  redirect("/owner");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

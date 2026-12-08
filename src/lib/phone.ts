/**
 * Sri Lankan mobile numbers → canonical "947XXXXXXXX".
 * Accepts 0771234567, 771234567, +94 77 123 4567, 94771234567.
 * Returns null if it is not a valid LK mobile number.
 */
export function normalizeLkMobile(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let local: string;
  if (digits.length === 11 && digits.startsWith("94")) local = digits.slice(2);
  else if (digits.length === 10 && digits.startsWith("0")) local = digits.slice(1);
  else if (digits.length === 9) local = digits;
  else return null;
  return /^7\d{8}$/.test(local) ? "94" + local : null;
}

/** 94771234567 → 077 123 4567 */
export function formatLkMobile(canonical: string): string {
  const local = "0" + canonical.slice(2);
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

/**
 * Staff log in with phone + PIN. Supabase needs an email, so each staff
 * account uses a hidden address on a reserved domain (no email is ever sent).
 */
export const STAFF_EMAIL_DOMAIN = "staff.bus-potha.invalid";
export function staffEmail(canonicalPhone: string): string {
  return `${canonicalPhone}@${STAFF_EMAIL_DOMAIN}`;
}

export const PIN_PATTERN = /^\d{6}$/;

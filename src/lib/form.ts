import type { MessageKey } from "@/i18n/translate";

/** What every Server Action returns to its form. */
export type ActionState =
  | {
      ok?: boolean;
      error?: MessageKey;
      message?: MessageKey;
      vars?: Record<string, string | number>;
      pin?: { name: string; phone: string; pin: string };
    }
  | undefined;

export class FormError extends Error {
  constructor(public key: MessageKey) {
    super(key);
  }
}

export const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export function requiredText(fd: FormData, k: string): string {
  const v = text(fd, k);
  if (!v) throw new FormError("errors.required");
  return v;
}

export const optText = (fd: FormData, k: string) => text(fd, k) || null;

export function optNumber(fd: FormData, k: string, { min = 0, integer = false } = {}): number | null {
  const v = text(fd, k).replace(/,/g, "");
  if (!v) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || (integer && !Number.isInteger(n))) throw new FormError("errors.invalidNumber");
  return n;
}

export function requiredNumber(fd: FormData, k: string, opts?: { min?: number; integer?: boolean }): number {
  const n = optNumber(fd, k, opts);
  if (n === null) throw new FormError("errors.required");
  return n;
}

export function optDate(fd: FormData, k: string): string | null {
  const v = text(fd, k);
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new FormError("errors.invalidDate");
  return v;
}

export const checkbox = (fd: FormData, k: string) => fd.get(k) === "on";

export const isUniqueViolation = (e: { code?: string } | null) => e?.code === "23505";

/** Turn thrown FormErrors into a form message; rethrow everything else (incl. redirects). */
export function toState(e: unknown): ActionState {
  if (e instanceof FormError) return { error: e.key };
  throw e;
}

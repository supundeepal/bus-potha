export const locales = ["si", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "si";
export const LOCALE_COOKIE = "lang";

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (locales as readonly string[]).includes(v);
}

import "server-only";
import { cookies } from "next/headers";
import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from "./config";
import si from "./messages/si";
import en from "./messages/en";
import { makeT } from "./translate";

const all = { si, en };

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : defaultLocale;
}

export async function getMessages() {
  return all[await getLocale()];
}

/** Use in Server Components: const t = await getT(); t("home.login") */
export async function getT() {
  return makeT(await getMessages());
}

import Image from "next/image";
import { LangSwitch } from "@/components/LangSwitch";
import { BigLink } from "@/components/ui/BigButton";
import { getT } from "@/i18n/server";

export default async function Home() {
  const t = await getT();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-4">
      <header className="flex justify-end">
        <LangSwitch />
      </header>

      <section className="mt-10 flex flex-col items-center text-center">
        <Image src="/icons/icon-192.png" alt="" width={96} height={96} priority className="rounded-3xl shadow" />
        <h1 className="mt-5 text-3xl font-bold text-brand">{t("app.name")}</h1>
        <p className="mt-2 text-base text-slate-600">{t("app.tagline")}</p>
      </section>

      <ul className="mt-8 space-y-3 text-[15px] text-slate-700">
        <li className="rounded-2xl bg-white p-4 shadow-sm">
          <span className="font-semibold text-slate-900">{t("roles.owner")}: </span>
          {t("home.forOwners")}
        </li>
        <li className="rounded-2xl bg-white p-4 shadow-sm">
          <span className="font-semibold text-slate-900">{t("roles.conductor")}: </span>
          {t("home.forConductors")}
        </li>
      </ul>

      <div className="mt-auto space-y-3 pt-10">
        <BigLink href="/login">{t("home.login")}</BigLink>
        <BigLink href="/signup" variant="secondary">
          {t("home.signup")}
        </BigLink>
      </div>
    </main>
  );
}

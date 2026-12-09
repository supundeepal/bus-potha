import { LangSwitch } from "@/components/LangSwitch";
import { BigLink } from "@/components/ui/BigButton";
import { BusIllustration, CheckIcon, Logo, TicketIcon, TrendUpIcon } from "@/components/icons";
import { getT } from "@/i18n/server";

export default async function Home() {
  const t = await getT();

  return (
    <main className="flex min-h-dvh flex-col">
      <section className="bg-navy px-5 pb-6 pt-4 text-white">
        <div className="mx-auto max-w-md">
          <header className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-lg font-bold">
              <Logo size={40} /> {t("app.name")}
            </span>
            <LangSwitch />
          </header>
          <h1 className="mt-8 text-3xl font-bold leading-snug">{t("app.tagline")}</h1>
          <BusIllustration className="mt-4 w-full" />
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-8">
        <ul className="-mt-2 space-y-3 text-[15px] text-slate-700">
          <li className="flex gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <TrendUpIcon size={22} />
            </span>
            <span>
              <b className="block text-slate-900">{t("roles.owner")}</b>
              {t("home.forOwners")}
            </span>
          </li>
          <li className="flex gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-light text-accent-dark">
              <TicketIcon size={22} />
            </span>
            <span>
              <b className="block text-slate-900">{t("roles.conductor")}</b>
              {t("home.forConductors")}
            </span>
          </li>
          <li className="flex items-center gap-2 px-1 text-sm text-slate-600">
            <CheckIcon size={18} className="text-emerald-600" /> සිංහල · English
          </li>
        </ul>

        <div className="mt-auto space-y-3 pt-8">
          <BigLink href="/login">{t("home.login")}</BigLink>
          <BigLink href="/signup" variant="secondary">
            {t("home.signup")}
          </BigLink>
        </div>
      </div>
    </main>
  );
}

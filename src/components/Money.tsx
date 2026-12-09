import type { TFunction } from "@/i18n/translate";
import { formatLKR } from "@/lib/format";
import { kmPerLitre, type Totals } from "@/lib/reports";
import { TrendDownIcon, TrendUpIcon, TrophyIcon } from "@/components/icons";

/** Income / expenses / profit stat cards. `big` = the headline on the dashboard. */
export function MoneySummary({ totals, t, big = false }: { totals: Totals; t: TFunction; big?: boolean }) {
  const loss = totals.profit < 0;
  const extras = [
    totals.trips ? t("dash.trips", { n: totals.trips }) : null,
    totals.km ? t("dash.km", { n: totals.km.toLocaleString("en-LK") }) : null,
    kmPerLitre(totals) ? t("dash.kmPerLitre", { n: kmPerLitre(totals)! }) : null,
  ].filter(Boolean);
  const num = big ? "text-2xl" : "text-lg";
  return (
    <div>
      <dl className="grid grid-cols-2 gap-2">
        <div className="min-w-0 rounded-2xl bg-emerald-50 p-3">
          <dt className="flex items-center gap-1.5 text-sm font-medium text-emerald-800">
            <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <TrendUpIcon size={16} />
            </span>
            {t("dash.income")}
          </dt>
          <dd className={`mt-1 whitespace-nowrap font-bold text-emerald-900 ${num}`}>{formatLKR(totals.income)}</dd>
        </div>
        <div className="min-w-0 rounded-2xl bg-rose-50 p-3">
          <dt className="flex items-center gap-1.5 text-sm font-medium text-rose-800">
            <span className="flex size-7 items-center justify-center rounded-lg bg-rose-600 text-white">
              <TrendDownIcon size={16} />
            </span>
            {t("dash.expenses")}
          </dt>
          <dd className={`mt-1 whitespace-nowrap font-bold text-rose-800 ${num}`}>{formatLKR(totals.expenses)}</dd>
          {totals.wages > 0 && (
            <dd className="whitespace-nowrap text-sm font-medium text-rose-800">
              {t("dash.plusWages", { amount: formatLKR(totals.wages) })}
            </dd>
          )}
        </div>
      </dl>
      <div
        className={`mt-2 flex items-center gap-3 rounded-2xl px-3 py-2.5 text-white ${loss ? "bg-rose-700" : "bg-brand-dark"}`}
      >
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${loss ? "bg-white/15" : "bg-bus text-brand-dark"}`}>
          {loss ? <TrendDownIcon size={20} /> : <TrophyIcon size={20} />}
        </span>
        <span className="flex-1 font-semibold">{t(loss ? "dash.loss" : "dash.profit")}</span>
        <span className={`whitespace-nowrap font-bold ${big ? "text-3xl" : "text-xl"}`} data-testid="profit">
          {formatLKR(Math.abs(totals.profit))}
        </span>
      </div>
      {extras.length > 0 && <p className="mt-2 text-sm font-medium text-slate-600">{extras.join(" · ")}</p>}
    </div>
  );
}

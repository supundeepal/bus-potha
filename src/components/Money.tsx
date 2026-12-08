import type { TFunction } from "@/i18n/translate";
import { formatLKR } from "@/lib/format";
import { kmPerLitre, type Totals } from "@/lib/reports";

/** Big income / expenses / profit block. */
export function MoneySummary({ totals, t, big = false }: { totals: Totals; t: TFunction; big?: boolean }) {
  const loss = totals.profit < 0;
  const three = totals.wages > 0;
  const size = big && !three ? "text-2xl" : three ? "text-base" : "text-lg";
  const extras = [
    totals.trips ? t("dash.trips", { n: totals.trips }) : null,
    totals.km ? t("dash.km", { n: totals.km.toLocaleString("en-LK") }) : null,
    kmPerLitre(totals) ? t("dash.kmPerLitre", { n: kmPerLitre(totals)! }) : null,
  ].filter(Boolean);
  return (
    <div>
      <dl className={`grid gap-2 ${three ? "grid-cols-3" : "grid-cols-2"}`}>
        <div className="min-w-0 rounded-xl bg-teal-50 p-3">
          <dt className="text-sm text-teal-800">{t("dash.income")}</dt>
          <dd className={`whitespace-nowrap font-bold text-teal-900 ${size}`}>{formatLKR(totals.income)}</dd>
        </div>
        <div className="min-w-0 rounded-xl bg-red-50 p-3">
          <dt className="text-sm text-red-800">{t("dash.expenses")}</dt>
          <dd className={`whitespace-nowrap font-bold text-red-800 ${size}`}>{formatLKR(totals.expenses)}</dd>
        </div>
        {totals.wages > 0 && (
          <div className="min-w-0 rounded-xl bg-amber-50 p-3">
            <dt className="text-sm text-amber-900">{t("dash.wages")}</dt>
            <dd className={`whitespace-nowrap font-bold text-amber-900 ${size}`}>{formatLKR(totals.wages)}</dd>
          </div>
        )}
      </dl>
      <div className={`mt-2 flex items-baseline justify-between rounded-xl px-3 py-2 ${loss ? "bg-red-600 text-white" : "bg-brand text-white"}`}>
        <span className="font-medium">{t(loss ? "dash.loss" : "dash.profit")}</span>
        <span className={`font-bold ${big ? "text-3xl" : "text-xl"}`} data-testid="profit">
          {formatLKR(Math.abs(totals.profit))}
        </span>
      </div>
      {extras.length > 0 && <p className="mt-2 text-sm text-slate-600">{extras.join(" · ")}</p>}
    </div>
  );
}

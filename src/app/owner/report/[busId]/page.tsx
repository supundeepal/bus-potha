import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getT } from "@/i18n/server";
import { formatDateLK, formatLKR } from "@/lib/format";
import { getDailySummaries, PERIODS, periodRange, sumUp, type Period } from "@/lib/reports";
import { Card, EmptyState } from "@/components/ui/Card";
import { MoneySummary } from "@/components/Money";

/** One bus over a period: totals + one row per day. */
export default async function BusReport({
  params,
  searchParams,
}: {
  params: Promise<{ busId: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  const [{ busId }, sp] = await Promise.all([params, searchParams]);
  const period: Period = PERIODS.includes(sp.p as Period) ? (sp.p as Period) : "month";
  const owner = await requireOwner();
  const t = await getT();
  const locale = await getLocale();
  const supabase = await createClient();
  const { data: bus } = await supabase.from("buses").select("id, reg_no, nickname").eq("id", busId).eq("org_id", owner.orgId).maybeSingle();
  if (!bus) notFound();
  const { from, to } = periodRange(period);
  const rows = await getDailySummaries(owner.orgId, from, to, busId);

  return (
    <>
      <Link href={`/owner?p=${period}`} className="inline-flex min-h-11 items-center font-semibold text-brand">
        {t("dash.back")}
      </Link>
      <h1 className="text-2xl font-bold">
        {bus.reg_no}
        {bus.nickname && <span className="text-lg font-normal text-slate-500"> · {bus.nickname}</span>}
      </h1>
      <p className="mb-3 text-slate-600">
        {formatDateLK(from, locale)} – {formatDateLK(to, locale)}
      </p>
      <Card className="mb-6">
        <MoneySummary totals={sumUp(rows)} t={t} big />
      </Card>
      <h2 className="mb-3 text-lg font-bold">{t("dash.days")}</h2>
      {rows.length === 0 ? (
        <EmptyState>{t("dash.noData")}</EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm">
          {rows.map((r) => (
            <li key={r.day}>
              <Link href={`/owner/day/${busId}?date=${r.day}`} className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{formatDateLK(r.day, locale)}</p>
                  <p className="text-sm text-slate-500">
                    {t("dash.income")} {formatLKR(r.income)} · {t("dash.expenses")} {formatLKR(r.expenses + r.wages)}
                  </p>
                </div>
                <span className={`font-bold ${r.profit < 0 ? "text-red-700" : "text-brand"}`}>
                  {r.profit < 0 ? "−" : ""}
                  {formatLKR(Math.abs(r.profit))}
                </span>
                <span aria-hidden className="text-2xl text-slate-400">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

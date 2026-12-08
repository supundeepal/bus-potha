import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getT } from "@/i18n/server";
import { formatDateLK, todayLK } from "@/lib/format";
import { getDailySummaries, PERIODS, periodRange, sumUp, type Period } from "@/lib/reports";
import { Badge, Card, EmptyState } from "@/components/ui/Card";
import { MoneySummary } from "@/components/Money";
import type { Bus, DutyDay, Staff } from "@/lib/types";
import type { MessageKey } from "@/i18n/translate";

const periodLabel: Record<Period, MessageKey> = {
  today: "dash.today",
  yesterday: "dash.yesterday",
  month: "dash.month",
  lastmonth: "dash.lastMonth",
};

export default async function OwnerDashboard({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const sp = await searchParams;
  const period: Period = PERIODS.includes(sp.p as Period) ? (sp.p as Period) : "today";
  const owner = await requireOwner();
  const t = await getT();
  const locale = await getLocale();
  const { from, to } = periodRange(period);
  const singleDay = from === to;
  const supabase = await createClient();

  const [rows, { data: buses }, { data: duties }, { data: staff }, { data: running }] = await Promise.all([
    getDailySummaries(owner.orgId, from, to),
    supabase.from("buses").select("id, reg_no, nickname, active").eq("org_id", owner.orgId).order("reg_no"),
    singleDay
      ? supabase.from("duty_days").select("*").eq("org_id", owner.orgId).eq("duty_date", from)
      : Promise.resolve({ data: [] }),
    supabase.from("staff").select("id, full_name").eq("org_id", owner.orgId),
    period === "today"
      ? supabase.from("trips").select("bus_id, trip_no").eq("org_id", owner.orgId).eq("status", "in_progress")
      : Promise.resolve({ data: [] }),
  ]);
  const busList = ((buses ?? []) as Pick<Bus, "id" | "reg_no" | "nickname" | "active">[]).filter(
    (b) => b.active || rows.some((r) => r.bus_id === b.id),
  );
  const dutyList = (duties ?? []) as DutyDay[];
  const nameOf = (id: string | null) => ((staff ?? []) as Pick<Staff, "id" | "full_name">[]).find((s) => s.id === id)?.full_name;

  if (busList.length === 0) {
    return (
      <>
        <h1 className="mb-3 text-2xl font-bold">
          {t("owner.welcome")}! {owner.orgName}
        </h1>
        <EmptyState>{t("dash.noBuses")}</EmptyState>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {(["/owner/routes", "/owner/buses", "/owner/staff", "/owner/duty"] as const).map((href, i) => (
            <Link key={href} href={href} className="rounded-2xl bg-white p-4 font-semibold shadow-sm">
              {i + 1}) {t((["nav.routes", "nav.buses", "nav.staff", "nav.duty"] as const)[i])}
            </Link>
          ))}
        </div>
      </>
    );
  }

  const total = sumUp(rows);
  return (
    <>
      <nav className="mb-4 grid grid-cols-4 gap-1 rounded-2xl bg-slate-200 p-1" aria-label="period">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={p === "today" ? "/owner" : `/owner?p=${p}`}
            aria-current={p === period ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-xl px-1 text-center text-sm font-semibold leading-tight ${
              p === period ? "bg-white text-brand shadow-sm" : "text-slate-600"
            }`}
          >
            {t(periodLabel[p])}
          </Link>
        ))}
      </nav>

      <p className="mb-2 text-slate-600">
        {singleDay ? formatDateLK(from, locale) : `${formatDateLK(from, locale)} – ${formatDateLK(to, locale)}`}
      </p>
      <Card className="mb-6">
        <MoneySummary totals={total} t={t} big />
      </Card>

      <h2 className="mb-3 text-lg font-bold">{t("dash.perBus")}</h2>
      <ul className="space-y-3">
        {busList.map((b) => {
          const busRows = rows.filter((r) => r.bus_id === b.id);
          const duty = dutyList.find((d) => d.bus_id === b.id);
          const run = ((running ?? []) as { bus_id: string; trip_no: number }[]).find((r) => r.bus_id === b.id);
          const href = singleDay ? `/owner/day/${b.id}?date=${from}` : `/owner/report/${b.id}?p=${period}`;
          return (
            <li key={b.id}>
              <Link href={href} className="block rounded-2xl bg-white p-4 shadow-sm active:bg-slate-50">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-lg font-bold">
                      {b.reg_no}
                      {b.nickname && <span className="font-normal text-slate-500"> · {b.nickname}</span>}
                    </p>
                    {singleDay && duty && (
                      <p className="truncate text-sm text-slate-600">
                        {[nameOf(duty.conductor_id), nameOf(duty.driver_id)].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {run ? (
                      <Badge tone="amber">{t("dash.running", { n: run.trip_no })}</Badge>
                    ) : singleDay && duty ? (
                      <Badge tone={duty.status === "active" ? "green" : "slate"}>
                        {t(duty.status === "closed" ? "duty.statusClosed" : duty.status === "active" ? "duty.statusActive" : "duty.statusPlanned")}
                      </Badge>
                    ) : period === "today" && !duty ? (
                      <Badge tone="amber">{t("duty.notAssigned")}</Badge>
                    ) : null}
                    <span aria-hidden className="text-2xl text-slate-400">
                      ›
                    </span>
                  </div>
                </div>
                <MoneySummary totals={sumUp(busRows)} t={t} />
              </Link>
            </li>
          );
        })}
      </ul>
      {period === "today" && todayLK() === from && rows.length === 0 && (
        <p className="mt-4 text-center text-sm text-slate-500">{t("dash.noData")}</p>
      )}
    </>
  );
}

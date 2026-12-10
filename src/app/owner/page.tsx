import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getT } from "@/i18n/server";
import { addDays, daysUntil } from "@/lib/dates";
import { formatDateLK, todayLK } from "@/lib/format";
import { daysBetween, getDailySummaries, PERIODS, periodRange, sumUp, type Period } from "@/lib/reports";
import { Badge, Card, EmptyState } from "@/components/ui/Card";
import { MoneySummary } from "@/components/Money";
import { ExpenseBreakdown, IncomeExpenseChart } from "@/components/Charts";
import { AlertIcon, ChevronRight, CATEGORY_ICONS } from "@/components/icons";
import { BUS_EXPIRY_FIELDS, type Bus, type DutyDay, type Staff } from "@/lib/types";
import type { MessageKey } from "@/i18n/translate";

const periodLabel: Record<Period, MessageKey> = {
  today: "dash.today",
  yesterday: "dash.yesterday",
  week: "dash.week",
  month: "dash.month",
  lastmonth: "dash.lastMonth",
};
const TABS: Period[] = ["today", "yesterday", "week", "month"];

export default async function OwnerDashboard({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const sp = await searchParams;
  const period: Period = PERIODS.includes(sp.p as Period) ? (sp.p as Period) : "today";
  const owner = await requireOwner();
  const t = await getT();
  const locale = await getLocale();
  const { from, to } = periodRange(period);
  const singleDay = from === to;
  // The chart shows at least a week so a single day has context
  const chartFrom = singleDay ? addDays(to, -6) : from;
  const supabase = await createClient();

  const [chartRows, { data: buses }, { data: duties }, { data: staff }, { data: running }, { data: expenseRows }] =
    await Promise.all([
      getDailySummaries(owner.orgId, chartFrom, to),
      supabase.from("buses").select("*").eq("org_id", owner.orgId).order("reg_no"),
      singleDay
        ? supabase.from("duty_days").select("*").eq("org_id", owner.orgId).eq("duty_date", from)
        : Promise.resolve({ data: [] }),
      supabase.from("staff").select("id, full_name, role, driving_licence_expiry, active, pay_type, pay_rate").eq("org_id", owner.orgId),
      period === "today"
        ? supabase.from("trips").select("bus_id, trip_no").eq("org_id", owner.orgId).eq("status", "in_progress")
        : Promise.resolve({ data: [] }),
      supabase.from("expenses").select("category, amount").eq("org_id", owner.orgId).gte("expense_date", from).lte("expense_date", to),
    ]);
  const rows = chartRows.filter((r) => r.day >= from && r.day <= to);
  const allBuses = (buses ?? []) as Bus[];
  const busList = allBuses.filter((b) => b.active || rows.some((r) => r.bus_id === b.id));
  const dutyList = (duties ?? []) as DutyDay[];
  const staffList = (staff ?? []) as Pick<
    Staff,
    "id" | "full_name" | "role" | "driving_licence_expiry" | "active" | "pay_type" | "pay_rate"
  >[];
  const nameOf = (id: string | null) => staffList.find((s) => s.id === id)?.full_name;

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

  // Expiry reminders (bus papers + driving licences) within 30 days
  // Closed days of the last week where a paid crew member has no wage written yet
  const weekAgo = addDays(todayLK(), -7);
  const { data: closedRows } = await supabase
    .from("duty_days")
    .select("id, bus_id, duty_date, conductor_id, driver_id")
    .eq("org_id", owner.orgId)
    .eq("status", "closed")
    .gte("duty_date", weekAgo)
    .order("duty_date", { ascending: false });
  const closed = (closedRows ?? []) as Pick<DutyDay, "id" | "bus_id" | "duty_date" | "conductor_id" | "driver_id">[];
  const { data: paidRows } = closed.length
    ? await supabase.from("staff_payments").select("duty_day_id, staff_id").eq("kind", "wage").in("duty_day_id", closed.map((d) => d.id))
    : { data: [] };
  const paidSet = new Set((paidRows ?? []).map((p) => `${p.duty_day_id}:${p.staff_id}`));
  const unpaid = closed.flatMap((d) =>
    [d.conductor_id, d.driver_id].flatMap((id) => {
      const s = staffList.find((x) => x.id === id);
      if (!s || s.pay_type === "none" || !(Number(s.pay_rate) > 0) || paidSet.has(`${d.id}:${s.id}`)) return [];
      return [
        {
          key: `${d.id}:${s.id}`,
          name: s.full_name,
          bus: allBuses.find((b) => b.id === d.bus_id)?.reg_no ?? "",
          date: d.duty_date,
          href: `/owner/day/${d.bus_id}?date=${d.duty_date}`,
        },
      ];
    }),
  );

  const alerts = [
    ...allBuses
      .filter((b) => b.active)
      .flatMap((b) =>
        BUS_EXPIRY_FIELDS.filter(([k]) => b[k]).map(([k, label]) => ({
          key: b.id + k,
          who: b.reg_no,
          label: t(label),
          days: daysUntil(b[k]!),
          href: `/owner/buses/${b.id}`,
        })),
      ),
    ...staffList
      .filter((s) => s.active && s.driving_licence_expiry)
      .map((s) => ({
        key: s.id,
        who: s.full_name,
        label: t("dash.licence"),
        days: daysUntil(s.driving_licence_expiry!),
        href: `/owner/staff/${s.id}`,
      })),
  ]
    .filter((a) => a.days <= 30)
    .sort((a, b) => a.days - b.days);

  const total = sumUp(rows);
  const byDay = new Map<string, { income: number; expenses: number }>();
  for (const r of chartRows) {
    const d = byDay.get(r.day) ?? { income: 0, expenses: 0 };
    d.income += r.income;
    d.expenses += r.expenses + r.wages;
    byDay.set(r.day, d);
  }
  const points = daysBetween(chartFrom, to).map((day) => ({ day, ...(byDay.get(day) ?? { income: 0, expenses: 0 }) }));
  const byCat = new Map<string, number>();
  for (const e of (expenseRows ?? []) as { category: string; amount: number }[])
    byCat.set(e.category, (byCat.get(e.category) ?? 0) + Number(e.amount));
  const breakdown = [...byCat].map(([category, amount]) => ({ category: category as keyof typeof CATEGORY_ICONS, amount }));

  return (
    <>
      <nav className="mb-4 grid grid-cols-4 gap-1 rounded-2xl bg-slate-200 p-1" aria-label="period">
        {TABS.map((p) => (
          <Link
            key={p}
            href={p === "today" ? "/owner" : `/owner?p=${p}`}
            aria-current={p === period ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-xl px-1 text-center text-sm font-semibold leading-tight ${
              p === period ? "bg-brand text-white shadow-sm" : "text-slate-700"
            }`}
          >
            {t(periodLabel[p])}
          </Link>
        ))}
      </nav>

      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className="font-medium text-slate-700">
          {singleDay ? formatDateLK(from, locale) : `${formatDateLK(from, locale)} – ${formatDateLK(to, locale)}`}
        </p>
        {period === "month" && (
          <Link href="/owner?p=lastmonth" className="text-sm font-semibold text-brand">
            ‹ {t("dash.lastMonth")}
          </Link>
        )}
        {period === "lastmonth" && (
          <Link href="/owner?p=month" className="text-sm font-semibold text-brand">
            {t("dash.month")} ›
          </Link>
        )}
      </div>
      <Card className="mb-4">
        <MoneySummary totals={total} t={t} big />
      </Card>

      {unpaid.length > 0 && (
        <Card className="mb-4 border-l-4 border-accent">
          <h2 className="mb-2 font-bold">{t("pay.unpaidTitle")}</h2>
          <ul className="divide-y divide-slate-100">
            {unpaid.slice(0, 6).map((u) => (
              <li key={u.key}>
                <Link href={u.href} className="flex min-h-11 items-center gap-2 py-1.5 text-[15px]">
                  <span className="min-w-0 flex-1">
                    <b>{u.name}</b> · {u.bus} · {formatDateLK(u.date, locale)}
                  </span>
                  <ChevronRight size={18} className="text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {alerts.length > 0 && (
        <Card className="mb-4 border-l-4 border-amber-500">
          <h2 className="mb-2 flex items-center gap-2 font-bold text-amber-900">
            <AlertIcon size={20} /> {t("dash.alerts")}
          </h2>
          <ul className="divide-y divide-slate-100">
            {alerts.slice(0, 6).map((a) => (
              <li key={a.key}>
                <Link href={a.href} className="flex min-h-11 items-center gap-2 py-1.5 text-[15px]">
                  <span className="min-w-0 flex-1">
                    <b>{a.who}</b> · {a.label}
                  </span>
                  <Badge tone={a.days < 0 ? "red" : "amber"}>
                    {a.days < 0 ? t("bus.expired") : t("bus.expiresIn", { n: a.days })}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mb-4">
        <IncomeExpenseChart points={points} t={t} highlight={singleDay ? to : undefined} />
      </Card>

      <h2 className="mb-3 text-lg font-bold">{t("dash.perBus")}</h2>
      <ul className="mb-4 space-y-3">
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
                  <div className="flex shrink-0 items-center gap-1">
                    {run ? (
                      <Badge tone="amber">{t("dash.running", { n: run.trip_no })}</Badge>
                    ) : singleDay && duty ? (
                      <Badge tone={duty.status === "active" ? "green" : "slate"}>
                        {t(duty.status === "closed" ? "duty.statusClosed" : duty.status === "active" ? "duty.statusActive" : "duty.statusPlanned")}
                      </Badge>
                    ) : period === "today" && !duty ? (
                      <Badge tone="amber">{t("duty.notAssigned")}</Badge>
                    ) : null}
                    <ChevronRight size={20} className="text-slate-400" />
                  </div>
                </div>
                <MoneySummary totals={sumUp(busRows)} t={t} />
              </Link>
            </li>
          );
        })}
      </ul>

      {breakdown.length > 0 && (
        <Card className="mb-4">
          <ExpenseBreakdown rows={breakdown} t={t} />
        </Card>
      )}
      {period === "today" && todayLK() === from && rows.length === 0 && (
        <p className="mt-4 text-center text-sm text-slate-500">{t("dash.noData")}</p>
      )}
    </>
  );
}

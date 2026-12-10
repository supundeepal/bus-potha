import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getT } from "@/i18n/server";
import { Badge, Card, EmptyState, PageTitle, SmallLink } from "@/components/ui/Card";
import { formatDateLK, formatLKR, todayLK } from "@/lib/format";
import { addMonths, advanceBalance, isMonth, monthRange, readPaySettings, summarizePay, type Payment } from "@/lib/pay";
import type { Staff } from "@/lib/types";

const navBtn =
  "flex min-h-11 items-center justify-center rounded-xl bg-white px-4 text-[15px] font-semibold shadow-sm active:bg-slate-50";

/** Pay for one month: a line per staff member, then every payment. */
export default async function PayPage({ searchParams }: { searchParams: Promise<{ m?: string; staff?: string }> }) {
  const sp = await searchParams;
  const month = isMonth(sp.m) ? sp.m : todayLK().slice(0, 7);
  const { from, to } = monthRange(month);
  const owner = await requireOwner();
  const t = await getT();
  const locale = await getLocale();
  const supabase = await createClient();

  const [{ data: staffRows }, { data: payRows }, { data: loanRows }, { data: duties }, { data: buses }, { data: org }] =
    await Promise.all([
      supabase.from("staff").select("*").eq("org_id", owner.orgId).order("role").order("full_name"),
      supabase
        .from("staff_payments")
        .select("*")
        .eq("org_id", owner.orgId)
        .gte("pay_date", from)
        .lte("pay_date", to)
        .order("pay_date", { ascending: false })
        .order("created_at", { ascending: false }),
      // Advances are owed until recovered, whatever the month
      supabase.from("staff_payments").select("staff_id, kind, amount").eq("org_id", owner.orgId).in("kind", ["advance", "deduction"]),
      supabase
        .from("duty_days")
        .select("conductor_id, driver_id")
        .eq("org_id", owner.orgId)
        .eq("status", "closed")
        .gte("duty_date", from)
        .lte("duty_date", to),
      supabase.from("buses").select("id, reg_no").eq("org_id", owner.orgId),
      supabase.from("organizations").select("settings").eq("id", owner.orgId).single(),
    ]);
  const settings = readPaySettings(org?.settings);
  const staff = (staffRows ?? []) as Staff[];
  const filter = staff.find((s) => s.id === sp.staff);
  const payments = ((payRows ?? []) as Payment[]).filter((p) => !filter || p.staff_id === filter.id);
  const loans = (loanRows ?? []) as Pick<Payment, "staff_id" | "kind" | "amount">[];
  const dutyRows = (duties ?? []) as { conductor_id: string | null; driver_id: string | null }[];

  const people = staff
    .filter((s) => !filter || s.id === filter.id)
    .map((s) => {
      const sum = summarizePay(payments.filter((p) => p.staff_id === s.id));
      return {
        s,
        sum,
        owed: advanceBalance(summarizePay(loans.filter((p) => p.staff_id === s.id))),
        days: dutyRows.filter((d) => d.conductor_id === s.id || d.driver_id === s.id).length,
      };
    })
    .filter((x) => x.s.active || x.sum.wages || x.sum.bonus || x.owed || x.days);
  const monthTotal = people.reduce((n, x) => n + x.sum.wages + x.sum.bonus, 0);
  const nameOf = (id: string) => staff.find((s) => s.id === id)?.full_name ?? "—";
  const busOf = (id: string | null) => (buses ?? []).find((b) => b.id === id)?.reg_no as string | undefined;
  const who = (uid: string | null) =>
    uid === owner.userId ? t("expense.byOwner") : (uid && staff.find((s) => s.user_id === uid)?.full_name) || "—";
  const monthLabel = new Intl.DateTimeFormat(locale === "si" ? "si-LK" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
  const q = (m: string) => `/owner/pay?m=${m}${filter ? `&staff=${filter.id}` : ""}`;

  return (
    <>
      <PageTitle
        title={t("pay.title")}
        action={<SmallLink href={`/owner/pay/new${filter ? `?staff=${filter.id}` : ""}`}>{t("pay.add")}</SmallLink>}
      />

      <div className="mb-3 flex items-center justify-between gap-2">
        <Link href={q(addMonths(month, -1))} className={navBtn} aria-label="previous month">
          ‹
        </Link>
        <p className="text-lg font-semibold">{monthLabel}</p>
        <Link href={q(addMonths(month, 1))} className={navBtn} aria-label="next month">
          ›
        </Link>
      </div>

      {filter && (
        <p className="mb-3 flex items-center justify-between gap-2">
          <span className="text-lg font-bold">{filter.full_name}</span>
          <Link href={`/owner/pay?m=${month}`} className="min-h-11 content-center font-semibold text-brand">
            {t("pay.allStaff")}
          </Link>
        </p>
      )}

      <Card className="mb-4 flex items-baseline justify-between gap-2">
        <span className="text-slate-600">{t("pay.total")}</span>
        <span className="text-2xl font-bold" data-testid="pay-total">
          {formatLKR(monthTotal)}
        </span>
      </Card>

      <h2 className="mb-2 text-lg font-bold">{t("pay.people")}</h2>
      <ul className="mb-6 space-y-2">
        {people.map(({ s, sum, owed, days }) => (
          <li key={s.id}>
            <Link
              href={`/owner/pay?m=${month}&staff=${s.id}`}
              className={`block rounded-2xl bg-white p-4 shadow-sm active:bg-slate-50 ${s.active ? "" : "opacity-60"}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-semibold">{s.full_name}</p>
                <p className="text-lg font-bold">{formatLKR(sum.wages + sum.bonus)}</p>
              </div>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                <Badge tone={s.role === "conductor" ? "green" : "slate"}>{t(`roles.${s.role}`)}</Badge>
                <span>{t("pay.days", { n: days })}</span>
                {sum.bonus > 0 && (
                  <span>
                    {t("pay.bonus")} {formatLKR(sum.bonus)}
                  </span>
                )}
                {settings.advances && owed !== 0 && (
                  <span className="font-semibold text-amber-800">
                    {t("pay.advanceOwed")} {formatLKR(owed)}
                  </span>
                )}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mb-2 text-lg font-bold">{t("pay.entries")}</h2>
      {payments.length === 0 ? (
        <EmptyState>{t("pay.empty")}</EmptyState>
      ) : (
        <ul className="space-y-2">
          {payments.map((p) => (
            <li key={p.id}>
              <Link href={`/owner/pay/${p.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm active:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {nameOf(p.staff_id)} · <span className="font-normal">{t(`payKind.${p.kind}`)}</span>
                  </p>
                  <p className="text-sm text-slate-600">
                    {formatDateLK(p.pay_date, locale)}
                    {busOf(p.bus_id) && ` · ${busOf(p.bus_id)}`}
                    {p.note && ` · ${p.note}`}
                  </p>
                  <p className="text-sm text-slate-400">{t("pay.enteredBy", { name: who(p.entered_by) })}</p>
                </div>
                <span className={`font-bold ${p.kind === "deduction" ? "text-emerald-700" : ""}`}>
                  {p.kind === "deduction" ? "−" : ""}
                  {formatLKR(p.amount)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

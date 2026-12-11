import Link from "next/link";
import { getT } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { canAddExpense, canConduct, getCrewShared, getMyOpenDuties, lastOdometer, tripIncome, type TicketEntry, type Trip } from "@/lib/crew";
import { formatLKR, formatTimeLK, todayLK } from "@/lib/format";
import { Badge, Card, EmptyState } from "@/components/ui/Card";
import { BigLink } from "@/components/ui/BigButton";
import type { Bus, DutyDay, Route } from "@/lib/types";
import type { Expense } from "@/lib/expenses";
import { BusIllustration, GaugeIcon, PlayIcon, RouteIcon, UserIcon } from "@/components/icons";
import { CloseDayForm, StartDayForm, StartTripButtons } from "./DutyForms";
import { getPaySettings } from "@/lib/crew-pay";
import { suggestedPay } from "@/lib/pay";

export default async function CrewHome() {
  const { me, duties } = await getMyOpenDuties();
  const t = await getT();
  const [paySettings, shared] = await Promise.all([getPaySettings(me.orgId), getCrewShared(me.orgId)]);
  const payLink = paySettings.staffSeePay && (
    <BigLink href="/c/pay" variant="secondary">
      {t("pay.mine")}
    </BigLink>
  );

  if (duties.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">
          {t("conductor.hello")}, {me.fullName}
        </h1>
        <EmptyState>{t("conductor.noDuty")}</EmptyState>
        {payLink}
      </div>
    );
  }

  const supabase = await createClient();
  const dutyIds = duties.map((d) => d.id);
  const crewIds = [...new Set(duties.flatMap((d) => [d.driver_id, d.conductor_id]).filter(Boolean) as string[])];
  const [{ data: buses }, { data: routes }, { data: crew }, { data: trips }, { data: expenses }] = await Promise.all([
    supabase.from("buses").select("id, reg_no, nickname").in("id", duties.map((d) => d.bus_id)),
    supabase.from("routes").select("*").in("id", duties.map((d) => d.route_id).filter(Boolean) as string[]),
    // RLS: own row and duty partners only
    supabase.from("staff").select("id, user_id, full_name, pay_type, pay_rate").in("id", crewIds),
    supabase.from("trips").select("*").in("duty_day_id", dutyIds).order("trip_no"),
    // RLS: own expenses, plus the crew-mate's when both may enter everything
    supabase.from("expenses").select("*").in("duty_day_id", dutyIds).order("created_at"),
  ]);
  const expenseRows = (expenses ?? []) as Expense[];
  const tripRows = (trips ?? []) as Trip[];
  const { data: entries } = tripRows.length
    ? await supabase.from("trip_ticket_entries").select("trip_id, amount").in("trip_id", tripRows.map((x) => x.id))
    : { data: [] };
  const entryRows = (entries ?? []) as Pick<TicketEntry, "trip_id" | "amount">[];
  const nameOf = (id: string | null) => (crew ?? []).find((s) => s.id === id)?.full_name as string | undefined;

  return (
    <div className="space-y-6">
      {await Promise.all(
        duties.map(async (duty) => {
          const bus = (buses ?? []).find((b) => b.id === duty.bus_id) as Pick<Bus, "reg_no" | "nickname"> | undefined;
          const route = ((routes ?? []) as Route[]).find((r) => r.id === duty.route_id);
          const dutyTrips = tripRows.filter((x) => x.duty_day_id === duty.id);
          const income = (x: Trip) => tripIncome(x, entryRows.filter((e) => e.trip_id === x.id));
          const writable = canConduct(me, duty, shared);
          const running = dutyTrips.find((x) => x.status === "in_progress");
          const counted = dutyTrips.filter((x) => x.status !== "cancelled");
          const total = counted.reduce((s, x) => s + income(x), 0);
          const lastDir = counted.at(-1)?.direction;
          const partner = me.role === "conductor" ? duty.driver_id : duty.conductor_id;
          const dirLabel = (dir: "up" | "down") =>
            route
              ? dir === "up"
                ? `${route.start_point} → ${route.end_point}`
                : `${route.end_point} → ${route.start_point}`
              : t(`conductor.${dir}`);
          return (
            <div key={duty.id} className="space-y-4">
              <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="relative bg-gradient-to-b from-sky-200 to-blue-100 px-6 pt-4">
                  <BusIllustration className="mx-auto block w-full max-w-72" />
                  <div className="absolute right-3 top-3 whitespace-nowrap">
                    <StatusBadge duty={duty} t={t} />
                  </div>
                </div>
                <div className="space-y-1.5 p-4">
                  <p className="text-2xl font-bold tracking-wide">
                    {bus?.reg_no}
                    {bus?.nickname && <span className="text-lg font-normal text-slate-500"> · {bus.nickname}</span>}
                  </p>
                  {route && (
                    <p className="flex items-center gap-2 font-medium text-slate-800">
                      <RouteIcon size={20} className="shrink-0 text-brand" />
                      <span>
                        {route.route_no && <b className="text-brand">{route.route_no} </b>}
                        {route.name}
                      </span>
                    </p>
                  )}
                  {partner && (
                    <p className="flex items-center gap-2 text-slate-700">
                      <UserIcon size={20} className="shrink-0 text-brand" />
                      {t(me.role === "conductor" ? "conductor.driverIs" : "conductor.conductorIs", { name: nameOf(partner) ?? "" })}
                    </p>
                  )}
                  {duty.start_odometer !== null && (
                    <p className="flex items-center gap-2 text-slate-700">
                      <GaugeIcon size={20} className="shrink-0 text-brand" />
                      {t("conductor.odoAt", { n: duty.start_odometer.toLocaleString("en-LK") })}
                    </p>
                  )}
                  {duty.duty_date !== todayLK() && <p className="font-medium text-amber-800">{t("conductor.yesterdayOpen")}</p>}
                  {duty.status === "closed" && (
                    <p className="font-semibold text-slate-800">{t("conductor.closed", { km: duty.km ?? 0 })}</p>
                  )}
                </div>
              </section>

              {writable && duty.start_odometer === null && (
                <StartDayForm dutyId={duty.id} lastOdo={await lastOdometer(duty.bus_id, duty.duty_date)} />
              )}

              {writable && duty.start_odometer !== null && (
                running ? (
                  <BigLink href={`/c/trip/${running.id}`} className="min-h-20 text-xl">
                    <PlayIcon size={26} />
                    {t("conductor.continueTrip", { n: running.trip_no })}
                  </BigLink>
                ) : (
                  <StartTripButtons
                    dutyId={duty.id}
                    options={[
                      { dir: "up", label: dirLabel("up") },
                      { dir: "down", label: dirLabel("down") },
                    ]}
                    suggested={lastDir === "up" ? "down" : lastDir === "down" ? "up" : undefined}
                  />
                )
              )}

              <Card>
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold">{t("conductor.tripsTitle")}</h2>
                  <p className="text-right">
                    <span className="block text-sm text-slate-500">{t("conductor.dayIncome")}</span>
                    <span className="text-xl font-bold text-brand">{formatLKR(total)}</span>
                  </p>
                </div>
                {dutyTrips.length === 0 ? (
                  <p className="text-slate-500">{t("conductor.noTrips")}</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {[...dutyTrips].reverse().map((x) => {
                      const row = (
                        <div className={`flex min-h-14 items-center gap-3 py-2 ${x.status === "cancelled" ? "opacity-50" : ""}`}>
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light font-bold text-brand-dark">
                            {x.trip_no}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{dirLabel(x.direction)}</p>
                            <p className="text-sm text-slate-500">
                              {formatTimeLK(x.start_time)}
                              {x.end_time && ` – ${formatTimeLK(x.end_time)}`}
                              {x.status !== "completed" && (
                                <>
                                  {" · "}
                                  <span className={x.status === "in_progress" ? "font-semibold text-amber-700" : ""}>
                                    {t(x.status === "in_progress" ? "trip.inProgress" : "trip.cancelled")}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                          {x.status !== "cancelled" && <span className="font-semibold">{formatLKR(income(x))}</span>}
                          {writable && x.status !== "cancelled" && (
                            <span aria-hidden className="text-2xl text-slate-400">
                              ›
                            </span>
                          )}
                        </div>
                      );
                      return (
                        <li key={x.id}>
                          {writable && x.status !== "cancelled" ? <Link href={`/c/trip/${x.id}`}>{row}</Link> : row}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              {writable && duty.start_odometer !== null && !running && counted.length > 0 && (
                <CloseDayForm
                  dutyId={duty.id}
                  startOdo={duty.start_odometer}
                  income={total}
                  spent={expenseRows.filter((e) => e.duty_day_id === duty.id).reduce((n, e) => n + Number(e.amount), 0)}
                  pay={
                    paySettings.crewTakesPay
                      ? [duty.conductor_id, duty.driver_id].flatMap((id) => {
                          const s = (crew ?? []).find((x) => x.id === id);
                          if (!s) return [];
                          const trips = counted.filter((x) => x.status === "completed").length;
                          return [{ staffId: s.id, name: s.full_name, suggested: suggestedPay(s, { trips, income: total }) }];
                        })
                      : undefined
                  }
                />
              )}

              <ExpenseList
                t={t}
                expenses={expenseRows.filter((e) => e.duty_day_id === duty.id)}
                writable={canAddExpense(me, duty)}
                addHref={`/c/expense/new?duty=${duty.id}`}
                income={writable ? total : null}
                shared={shared}
                byOther={(uid) => (uid && uid !== me.userId ? ((crew ?? []).find((x) => x.user_id === uid)?.full_name ?? "") : "")}
              />
            </div>
          );
        }),
      )}
      {payLink}
    </div>
  );
}

function ExpenseList({
  t,
  expenses,
  writable,
  addHref,
  income,
  shared,
  byOther,
}: {
  t: Awaited<ReturnType<typeof getT>>;
  expenses: Expense[];
  writable: boolean;
  addHref: string;
  income: number | null;
  shared: boolean;
  /** Name of whoever entered it, when it was not me. */
  byOther: (uid: string | null) => string;
}) {
  if (!writable && expenses.length === 0) return null;
  const spent = expenses.reduce((s, e) => s + Number(e.amount), 0);
  return (
    <Card>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{t(shared ? "expense.dayList" : "expense.mine")}</h2>
        <p className="text-right">
          <span className="block text-sm text-slate-500">{t("expense.total")}</span>
          <span className="text-xl font-bold text-red-700">{formatLKR(spent)}</span>
        </p>
      </div>
      {expenses.length > 0 && (
        <ul className="mb-3 divide-y divide-slate-100">
          {expenses.map((e) => {
            const row = (
              <div className="flex min-h-14 items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {t(`expenseCategory.${e.category}`)}
                    {e.receipt_path && <span className="ml-2 text-sm text-slate-400">📷</span>}
                  </p>
                  <p className="truncate text-sm text-slate-500">
                    {e.category === "fuel"
                      ? t("expense.litresAt", { l: Number(e.litres), odo: (e.odometer ?? 0).toLocaleString("en-LK") })
                      : (e.note ?? "")}
                    {byOther(e.entered_by) && ` · ${byOther(e.entered_by)}`}
                  </p>
                </div>
                <span className="font-semibold">{formatLKR(e.amount)}</span>
                {writable && (
                  <span aria-hidden className="text-2xl text-slate-400">
                    ›
                  </span>
                )}
              </div>
            );
            return <li key={e.id}>{writable ? <Link href={`/c/expense/${e.id}`}>{row}</Link> : row}</li>;
          })}
        </ul>
      )}
      {income !== null && income > 0 && expenses.length > 0 && (
        <p className="mb-3 flex items-baseline justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
          <span className="text-sm text-slate-600">{t("expense.cashLeft")}</span>
          <span className="whitespace-nowrap text-lg font-bold">{formatLKR(income - spent)}</span>
        </p>
      )}
      {writable && (
        <BigLink href={addHref} variant="secondary">
          {t("expense.add")}
        </BigLink>
      )}
    </Card>
  );
}

function StatusBadge({ duty, t }: { duty: DutyDay; t: Awaited<ReturnType<typeof getT>> }) {
  if (duty.status === "closed") return <Badge>{t("duty.statusClosed")}</Badge>;
  if (duty.status === "active") return <Badge tone="green">{t("duty.statusActive")}</Badge>;
  return <Badge tone="amber">{t("duty.statusPlanned")}</Badge>;
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getT } from "@/i18n/server";
import { addDays, isIsoDate } from "@/lib/dates";
import { formatDateLK, formatLKR, formatTimeLK, todayLK } from "@/lib/format";
import { getDailySummaries, sumUp } from "@/lib/reports";
import { receiptUrls, type Expense } from "@/lib/expenses";
import { PHOTO_MAX_AGE_DAYS } from "@/jobs/photo-cleanup";
import { tripIncome, type TicketEntry, type Trip } from "@/lib/crew";
import { Badge, Card } from "@/components/ui/Card";
import { MoneySummary } from "@/components/Money";
import type { DutyDay, Route, Staff } from "@/lib/types";
import { suggestedPay, type Payment } from "@/lib/pay";
import { DayPayRow, type DayPayPerson } from "./DayPay";

const navBtn =
  "flex min-h-11 items-center justify-center rounded-xl bg-white px-4 text-[15px] font-semibold shadow-sm active:bg-slate-50";

/** Everything about one bus on one day: crew, trips with ticket numbers and photos, expenses with receipts. */
export default async function BusDay({
  params,
  searchParams,
}: {
  params: Promise<{ busId: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const [{ busId }, sp] = await Promise.all([params, searchParams]);
  const date = isIsoDate(sp.date) ? sp.date : todayLK();
  const owner = await requireOwner();
  const t = await getT();
  const locale = await getLocale();
  const supabase = await createClient();

  const [{ data: bus }, { data: dutyRow }, { data: expRows }, { data: staff }, summary] = await Promise.all([
    supabase.from("buses").select("id, reg_no, nickname").eq("id", busId).eq("org_id", owner.orgId).maybeSingle(),
    supabase.from("duty_days").select("*").eq("bus_id", busId).eq("org_id", owner.orgId).eq("duty_date", date).maybeSingle(),
    supabase.from("expenses").select("*").eq("bus_id", busId).eq("org_id", owner.orgId).eq("expense_date", date).order("created_at"),
    supabase.from("staff").select("id, user_id, full_name, role, pay_type, pay_rate").eq("org_id", owner.orgId),
    getDailySummaries(owner.orgId, date, date, busId),
  ]);
  if (!bus) notFound();
  const duty = dutyRow as DutyDay | null;
  const staffList = (staff ?? []) as Pick<Staff, "id" | "user_id" | "full_name" | "role" | "pay_type" | "pay_rate">[];
  const expenses = (expRows ?? []) as Expense[];

  let trips: Trip[] = [];
  let entries: TicketEntry[] = [];
  let photos: { trip_id: string; storage_path: string }[] = [];
  let route: Route | null = null;
  let wages: Payment[] = [];
  if (duty) {
    const [{ data: tr }, { data: rt }, { data: wg }] = await Promise.all([
      supabase.from("trips").select("*").eq("duty_day_id", duty.id).order("trip_no"),
      duty.route_id ? supabase.from("routes").select("*").eq("id", duty.route_id).maybeSingle() : Promise.resolve({ data: null }),
      supabase.from("staff_payments").select("*").eq("duty_day_id", duty.id).eq("kind", "wage").order("created_at"),
    ]);
    trips = (tr ?? []) as Trip[];
    wages = (wg ?? []) as Payment[];
    route = rt as Route | null;
    if (trips.length) {
      const ids = trips.map((x) => x.id);
      const [{ data: en }, { data: ph }] = await Promise.all([
        supabase.from("trip_ticket_entries").select("*").in("trip_id", ids).order("created_at"),
        supabase.from("trip_photos").select("trip_id, storage_path").in("trip_id", ids).order("created_at"),
      ]);
      entries = (en ?? []) as TicketEntry[];
      photos = (ph ?? []) as typeof photos;
    }
  }
  const [tripUrls, expUrls] = await Promise.all([
    photos.length
      ? supabase.storage
          .from("trip-photos")
          .createSignedUrls(photos.map((p) => p.storage_path), 3600)
          .then(({ data }) => Object.fromEntries((data ?? []).map((d) => [d.path, d.signedUrl])))
      : Promise.resolve({} as Record<string, string>),
    receiptUrls(expenses.map((e) => e.receipt_path)),
  ]);
  const dirLabel = (dir: "up" | "down") =>
    route ? (dir === "up" ? `${route.start_point} → ${route.end_point}` : `${route.end_point} → ${route.start_point}`) : t(`conductor.${dir}`);
  const who = (uid: string | null) =>
    (uid && staffList.find((s) => s.user_id === uid)?.full_name) || (uid === owner.userId ? t("expense.byOwner") : "—");

  const dayIncome = trips
    .filter((x) => x.status !== "cancelled")
    .reduce((n, x) => n + tripIncome(x, entries.filter((e) => e.trip_id === x.id)), 0);
  const completed = trips.filter((x) => x.status === "completed").length;
  const payPeople: DayPayPerson[] = duty
    ? [duty.conductor_id, duty.driver_id].flatMap((id) => {
        const s = staffList.find((x) => x.id === id);
        if (!s) return [];
        return [
          {
            staffId: s.id,
            name: s.full_name,
            roleLabel: t(`roles.${s.role}`),
            suggested: suggestedPay(s, { trips: completed, income: dayIncome }),
            hasRate: s.pay_type !== "none" && Number(s.pay_rate) > 0,
            paid: wages.filter((w) => w.staff_id === s.id).map((w) => ({ id: w.id, amount: Number(w.amount), by: who(w.entered_by) })),
          },
        ];
      })
    : [];

  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <Link href="/owner" className="inline-flex min-h-11 items-center font-semibold text-brand">
          {t("dash.back")}
        </Link>
        <div className="flex gap-2">
          <Link href={`/owner/day/${busId}?date=${addDays(date, -1)}`} className={navBtn} aria-label="previous day">
            ‹
          </Link>
          <Link href={`/owner/day/${busId}?date=${addDays(date, 1)}`} className={navBtn} aria-label="next day">
            ›
          </Link>
        </div>
      </div>
      <h1 className="text-2xl font-bold">
        {bus.reg_no}
        {bus.nickname && <span className="text-lg font-normal text-slate-500"> · {bus.nickname}</span>}
      </h1>
      <p className="mb-3 text-slate-600">{formatDateLK(date, locale)}</p>

      <Card className="mb-4">
        <MoneySummary totals={sumUp(summary)} t={t} big />
      </Card>

      {duty && (
        <Card className="mb-4 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold">{t("dash.crew")}</h2>
            <Badge tone={duty.status === "active" ? "green" : "slate"}>
              {t(duty.status === "closed" ? "duty.statusClosed" : duty.status === "active" ? "duty.statusActive" : "duty.statusPlanned")}
            </Badge>
          </div>
          {duty.conductor_id && (
            <p>
              {t("duty.conductor")}: {staffList.find((s) => s.id === duty.conductor_id)?.full_name}
            </p>
          )}
          {duty.driver_id && (
            <p>
              {t("duty.driver")}: {staffList.find((s) => s.id === duty.driver_id)?.full_name}
            </p>
          )}
          {route && <p className="text-slate-600">{route.name}</p>}
          {duty.start_odometer !== null && (
            <p className="text-slate-600">
              {t("dash.odometer", {
                a: duty.start_odometer.toLocaleString("en-LK"),
                b: duty.end_odometer !== null ? duty.end_odometer.toLocaleString("en-LK") : "…",
              })}
              {duty.km !== null && ` · ${t("dash.km", { n: duty.km })}`}
            </p>
          )}
        </Card>
      )}

      {duty && payPeople.length > 0 && (trips.length > 0 || wages.length > 0) && (
        <Card className="mb-4">
          <h2 className="font-bold">{t("pay.dayTitle")}</h2>
          <div className="divide-y divide-slate-100">
            {payPeople.map((p) => (
              <DayPayRow key={p.staffId} dutyId={duty.id} p={p} />
            ))}
          </div>
        </Card>
      )}

      <h2 className="mb-2 text-lg font-bold">{t("conductor.tripsTitle")}</h2>
      {trips.length === 0 ? (
        <p className="mb-4 text-slate-500">{t("dash.noTrips")}</p>
      ) : (
        <ul className="mb-6 space-y-3">
          {trips.map((x) => {
            const tripEntries = entries.filter((e) => e.trip_id === x.id);
            const tripPhotos = photos.filter((p) => p.trip_id === x.id);
            const cancelled = x.status === "cancelled";
            return (
              <li key={x.id}>
                <Card className={cancelled ? "opacity-50" : ""}>
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light font-bold text-brand-dark">
                      {x.trip_no}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{dirLabel(x.direction)}</p>
                      <p className="text-sm text-slate-500">
                        {formatTimeLK(x.start_time)}
                        {x.end_time && ` – ${formatTimeLK(x.end_time)}`}
                        {x.status !== "completed" && ` · ${t(x.status === "in_progress" ? "trip.inProgress" : "trip.cancelled")}`}
                      </p>
                    </div>
                    {!cancelled && <span className="text-lg font-bold">{formatLKR(tripIncome(x, tripEntries))}</span>}
                  </div>
                  {!cancelled && (tripEntries.length > 0 || Number(x.cash_no_ticket) > 0) && (
                    <table className="mt-3 w-full text-sm">
                      <tbody className="divide-y divide-slate-100">
                        {tripEntries
                          .filter((e) => e.end_serial > e.start_serial)
                          .map((e) => (
                            <tr key={e.id}>
                              <td className="py-1 font-semibold">{t("common.rs")} {Number(e.fare_value)}</td>
                              <td className="py-1 text-slate-500 tabular-nums">
                                {e.start_serial} → {e.end_serial}
                              </td>
                              <td className="py-1 text-right tabular-nums">
                                {e.end_serial - e.start_serial} × {Number(e.fare_value)}
                              </td>
                              <td className="py-1 text-right font-medium tabular-nums">{formatLKR(e.amount)}</td>
                            </tr>
                          ))}
                        {Number(x.cash_no_ticket) > 0 && (
                          <tr>
                            <td className="py-1" colSpan={3}>
                              {t("dash.cashNoTicket")}
                            </td>
                            <td className="py-1 text-right font-medium tabular-nums">{formatLKR(x.cash_no_ticket)}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  )}
                  {x.notes && <p className="mt-2 text-sm text-slate-600">{x.notes}</p>}
                  {tripPhotos.length > 0 && (
                    <div className="mt-3 grid grid-cols-4 gap-2">
                      {tripPhotos.map((p) =>
                        tripUrls[p.storage_path] ? (
                          <a key={p.storage_path} href={tripUrls[p.storage_path]} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element -- signed private URL */}
                            <img src={tripUrls[p.storage_path]} alt="" className="aspect-square w-full rounded-lg object-cover" />
                          </a>
                        ) : null,
                      )}
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mb-2 text-lg font-bold">{t("dash.expenses")}</h2>
      {expenses.length === 0 ? (
        <p className="text-slate-500">{t("dash.noExpenses")}</p>
      ) : (
        <ul className="space-y-2">
          {expenses.map((e) => {
            const url = e.receipt_path ? expUrls[e.receipt_path] : undefined;
            return (
              <li key={e.id}>
                <Card className="flex items-center gap-3">
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer" className="shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element -- signed private URL */}
                      <img src={url} alt="" className="size-14 rounded-lg object-cover" />
                    </a>
                  ) : (
                    <div className="size-14 shrink-0 rounded-lg bg-slate-100" />
                  )}
                  <Link href={`/owner/expenses/${e.id}`} className="flex min-w-0 flex-1 items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{t(`expenseCategory.${e.category}`)}</p>
                      {e.category === "fuel" && (
                        <p className="text-sm text-slate-600">
                          {t("expense.litresAt", { l: Number(e.litres), odo: (e.odometer ?? 0).toLocaleString("en-LK") })}
                        </p>
                      )}
                      {e.note && <p className="truncate text-sm text-slate-600">{e.note}</p>}
                      <p className="text-sm text-slate-400">{t("expense.enteredBy", { name: who(e.entered_by) })}</p>
                    </div>
                    <span className="font-bold">{formatLKR(e.amount)}</span>
                  </Link>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {Date.parse(todayLK()) - Date.parse(date) > PHOTO_MAX_AGE_DAYS * 86_400_000 && (
        <p className="mt-6 text-sm text-slate-500">{t("dash.photosExpired", { days: PHOTO_MAX_AGE_DAYS })}</p>
      )}
    </>
  );
}

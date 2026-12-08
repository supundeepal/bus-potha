import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getT } from "@/i18n/server";
import { Card, EmptyState, PageTitle, SmallLink } from "@/components/ui/Card";
import { addDays, isIsoDate } from "@/lib/dates";
import { formatDateLK, formatLKR, todayLK } from "@/lib/format";
import { receiptUrls, type Expense } from "@/lib/expenses";
import type { Bus } from "@/lib/types";

const navBtn =
  "flex min-h-12 items-center justify-center rounded-xl bg-white px-3 text-[15px] font-semibold shadow-sm active:bg-slate-50";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const sp = await searchParams;
  const today = todayLK();
  const date = isIsoDate(sp.date) ? sp.date : today;
  const owner = await requireOwner();
  const t = await getT();
  const locale = await getLocale();
  const supabase = await createClient();

  const [{ data: rows }, { data: buses }, { data: staff }] = await Promise.all([
    supabase.from("expenses").select("*").eq("org_id", owner.orgId).eq("expense_date", date).order("created_at"),
    supabase.from("buses").select("id, reg_no, nickname").eq("org_id", owner.orgId).order("reg_no"),
    supabase.from("staff").select("user_id, full_name").eq("org_id", owner.orgId).not("user_id", "is", null),
  ]);
  const expenses = (rows ?? []) as Expense[];
  const busList = (buses ?? []) as Pick<Bus, "id" | "reg_no" | "nickname">[];
  const urls = await receiptUrls(expenses.map((e) => e.receipt_path));
  const who = (uid: string | null) =>
    (uid && (staff ?? []).find((s) => s.user_id === uid)?.full_name) || (uid === owner.userId ? t("expense.byOwner") : "—");
  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <>
      <PageTitle
        title={t("expense.title")}
        action={busList.length > 0 && <SmallLink href={`/owner/expenses/new?date=${date}`}>{t("common.add")}</SmallLink>}
      />

      <form className="mb-3 grid grid-cols-[auto_1fr_auto] gap-2" action="/owner/expenses">
        <Link href={`/owner/expenses?date=${addDays(date, -1)}`} className={navBtn} aria-label="previous day">
          ‹
        </Link>
        <input
          type="date"
          name="date"
          defaultValue={date}
          aria-label={t("expense.date")}
          className="min-h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-lg"
        />
        <Link href={`/owner/expenses?date=${addDays(date, 1)}`} className={navBtn} aria-label="next day">
          ›
        </Link>
        <div className="col-span-3 grid grid-cols-2 gap-2">
          <Link href="/owner/expenses" className={navBtn}>
            {t("common.today")}
          </Link>
          <button type="submit" className={navBtn}>
            OK
          </button>
        </div>
      </form>

      <div className="mb-4 flex items-baseline justify-between gap-2">
        <p className="text-lg font-semibold">{formatDateLK(date, locale)}</p>
        <p className="text-right">
          <span className="block text-sm text-slate-500">{t("expense.total")}</span>
          <span className="text-xl font-bold text-red-700">{formatLKR(total)}</span>
        </p>
      </div>

      {busList.length === 0 ? (
        <EmptyState>{t("expense.noBus")}</EmptyState>
      ) : expenses.length === 0 ? (
        <EmptyState>{t("expense.empty")}</EmptyState>
      ) : (
        <ul className="space-y-2">
          {expenses.map((e) => {
            const bus = busList.find((b) => b.id === e.bus_id);
            const url = e.receipt_path ? urls[e.receipt_path] : undefined;
            return (
              <li key={e.id}>
                <Card className="flex items-center gap-3">
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer" className="shrink-0" aria-label={t("expense.viewReceipt")}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- signed private URL */}
                      <img src={url} alt="" className="size-16 rounded-xl object-cover" />
                    </a>
                  ) : (
                    <div className="size-16 shrink-0 rounded-xl bg-slate-100" />
                  )}
                  <Link href={`/owner/expenses/${e.id}`} className="flex min-w-0 flex-1 items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {t(`expenseCategory.${e.category}`)} <span className="font-normal text-slate-500">· {bus?.reg_no}</span>
                      </p>
                      {e.category === "fuel" && (
                        <p className="text-sm text-slate-600">
                          {t("expense.litresAt", { l: Number(e.litres), odo: (e.odometer ?? 0).toLocaleString("en-LK") })}
                        </p>
                      )}
                      {e.note && <p className="truncate text-sm text-slate-600">{e.note}</p>}
                      <p className="text-sm text-slate-400">{t("expense.enteredBy", { name: who(e.entered_by) })}</p>
                    </div>
                    <span className="font-bold">{formatLKR(e.amount)}</span>
                    <span aria-hidden className="text-2xl text-slate-400">
                      ›
                    </span>
                  </Link>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

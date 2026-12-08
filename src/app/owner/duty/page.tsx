import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getT } from "@/i18n/server";
import { EmptyState, PageTitle } from "@/components/ui/Card";
import { addDays, isIsoDate } from "@/lib/dates";
import { formatDateLK, todayLK } from "@/lib/format";
import type { Bus, DutyDay, Route, Staff } from "@/lib/types";
import { DutyRow } from "./DutyRow";
import { CopyButton } from "./CopyButton";

const navBtn =
  "flex min-h-12 items-center justify-center rounded-xl bg-white px-3 text-[15px] font-semibold shadow-sm active:bg-slate-50";

export default async function DutyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const sp = await searchParams;
  const today = todayLK();
  const date = isIsoDate(sp.date) ? sp.date : today;
  const owner = await requireOwner();
  const t = await getT();
  const locale = await getLocale();
  const supabase = await createClient();

  const [{ data: buses }, { data: routes }, { data: staff }, { data: duties }] = await Promise.all([
    supabase.from("buses").select("*").eq("org_id", owner.orgId).eq("active", true).order("reg_no"),
    supabase.from("routes").select("*").eq("org_id", owner.orgId).eq("active", true).order("name"),
    supabase.from("staff").select("*").eq("org_id", owner.orgId).eq("active", true).order("full_name"),
    supabase.from("duty_days").select("*").eq("org_id", owner.orgId).eq("duty_date", date),
  ]);
  const staffList = (staff ?? []) as Staff[];
  const dutyByBus = new Map(((duties ?? []) as DutyDay[]).map((d) => [d.bus_id, d]));

  return (
    <>
      <PageTitle title={t("duty.title")} />

      <form className="mb-3 grid grid-cols-[auto_1fr_auto] gap-2" action="/owner/duty">
        <Link href={`/owner/duty?date=${addDays(date, -1)}`} className={navBtn} aria-label="previous day">
          ‹
        </Link>
        <input
          type="date"
          name="date"
          defaultValue={date}
          aria-label={t("duty.date")}
          className="min-h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-lg"
        />
        <Link href={`/owner/duty?date=${addDays(date, 1)}`} className={navBtn} aria-label="next day">
          ›
        </Link>
        <div className="col-span-3 grid grid-cols-3 gap-2">
          <Link href={`/owner/duty?date=${today}`} className={navBtn}>
            {t("common.today")}
          </Link>
          <Link href={`/owner/duty?date=${addDays(today, 1)}`} className={navBtn}>
            {t("common.tomorrow")}
          </Link>
          <button type="submit" className={navBtn}>
            OK
          </button>
        </div>
      </form>

      <p className="mb-1 text-lg font-semibold">{formatDateLK(date, locale)}</p>
      <p className="mb-4 text-sm text-slate-600">{t("duty.hint")}</p>

      {(buses ?? []).length === 0 ? (
        <EmptyState>{t("duty.noBuses")}</EmptyState>
      ) : (
        <div className="space-y-3">
          <CopyButton date={date} />
          {((buses ?? []) as Bus[]).map((b) => (
            <DutyRow
              key={b.id + date}
              bus={b}
              date={date}
              duty={dutyByBus.get(b.id)}
              routes={(routes ?? []) as Route[]}
              drivers={staffList.filter((s) => s.role === "driver")}
              conductors={staffList.filter((s) => s.role === "conductor")}
            />
          ))}
        </div>
      )}
    </>
  );
}

import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getT } from "@/i18n/server";
import { Card, EmptyState } from "@/components/ui/Card";
import { BigLink } from "@/components/ui/BigButton";
import { formatDateLK, formatLKR, todayLK } from "@/lib/format";
import { getPaySettings } from "@/lib/crew-pay";
import { addMonths, advanceBalance, monthRange, summarizePay, type Payment } from "@/lib/pay";

/** A crew member's own payments (view only). RLS returns only their rows. */
export default async function MyPay() {
  const [me] = await requireStaff();
  const settings = await getPaySettings(me.orgId);
  if (!settings.staffSeePay) redirect("/c");
  const t = await getT();
  const locale = await getLocale();
  const supabase = await createClient();
  const month = todayLK().slice(0, 7);
  const from = monthRange(addMonths(month, -1)).from;

  const [{ data: recent }, { data: loans }] = await Promise.all([
    supabase
      .from("staff_payments")
      .select("*")
      .eq("staff_id", me.staffId)
      .gte("pay_date", from)
      .order("pay_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("staff_payments").select("kind, amount").eq("staff_id", me.staffId).in("kind", ["advance", "deduction"]),
  ]);
  const rows = (recent ?? []) as Payment[];
  const owed = advanceBalance(summarizePay((loans ?? []) as Pick<Payment, "kind" | "amount">[]));
  const months = [
    { label: t("pay.thisMonth"), rows: rows.filter((p) => p.pay_date.startsWith(month)) },
    { label: t("pay.lastMonth"), rows: rows.filter((p) => p.pay_date.startsWith(addMonths(month, -1))) },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t("pay.mine")}</h1>
      {settings.advances && owed !== 0 && (
        <Card className="flex items-baseline justify-between gap-2 bg-amber-50">
          <span className="font-medium text-amber-900">{t("pay.advanceOwed")}</span>
          <span className="text-xl font-bold text-amber-900">{formatLKR(owed)}</span>
        </Card>
      )}
      {months.map((m) => {
        const sum = summarizePay(m.rows);
        return (
          <Card key={m.label}>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold">{m.label}</h2>
              <span className="text-xl font-bold text-brand" data-testid="my-pay-total">
                {formatLKR(sum.wages + sum.bonus)}
              </span>
            </div>
            {m.rows.length === 0 ? (
              <p className="text-slate-500">{t("pay.mineEmpty")}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {m.rows.map((p) => (
                  <li key={p.id} className="flex min-h-12 items-center justify-between gap-2 py-2">
                    <div>
                      <p className="font-medium">{t(`payKind.${p.kind}`)}</p>
                      <p className="text-sm text-slate-500">
                        {formatDateLK(p.pay_date, locale)}
                        {p.note && ` · ${p.note}`}
                      </p>
                    </div>
                    <span className="font-semibold">
                      {p.kind === "deduction" ? "−" : ""}
                      {formatLKR(p.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
      {rows.length === 0 && owed === 0 && <EmptyState>{t("pay.mineEmpty")}</EmptyState>}
      <BigLink href="/c" variant="secondary">
        {t("dash.back")}
      </BigLink>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { FormError } from "@/components/ui/Field";
import { useFormAction } from "@/lib/useFormAction";
import { formatLKR } from "@/lib/format";
import { payDayWage } from "@/app/owner/pay/actions";

export type DayPayPerson = {
  staffId: string;
  name: string;
  roleLabel: string;
  suggested: number;
  hasRate: boolean;
  paid: { id: string; amount: number; by: string }[];
};

/** One crew member's wage for this day: already written, or a "Paid ✓" button. */
export function DayPayRow({ dutyId, p }: { dutyId: string; p: DayPayPerson }) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(payDayWage.bind(null, dutyId, p.staffId));

  return (
    <div className="space-y-2 py-3" data-testid={`daypay-${p.staffId}`}>
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">{p.name}</span>
        <span className="text-sm text-slate-500">{p.roleLabel}</span>
      </p>
      {p.paid.length > 0 ? (
        <ul className="space-y-1">
          {p.paid.map((x) => (
            <li key={x.id}>
              <Link href={`/owner/pay/${x.id}`} className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3">
                <span className="font-medium text-emerald-800">
                  ✓ {t("pay.paid")} <span className="text-sm font-normal text-emerald-700">· {x.by}</span>
                </span>
                <span className="font-bold text-emerald-900">{formatLKR(x.amount)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <form onSubmit={onSubmit} className="space-y-1">
          <div className="flex gap-2">
            <input
              name="amount"
              inputMode="decimal"
              autoComplete="off"
              defaultValue={p.suggested > 0 ? String(p.suggested) : ""}
              aria-label={`${p.name} ${t("pay.amount")}`}
              required
              className="min-h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-lg"
            />
            <button
              type="submit"
              disabled={pending}
              className="min-h-12 shrink-0 rounded-xl bg-accent px-4 font-semibold text-white active:bg-accent-dark disabled:opacity-50"
            >
              {pending ? t("common.loading") : t("pay.payBtn")}
            </button>
          </div>
          <p className="text-sm text-slate-500">
            {p.hasRate ? t("pay.suggested", { amount: formatLKR(p.suggested) }) : t("pay.noRate")}
          </p>
          <FormError message={state?.error && t(state.error)} />
        </form>
      )}
    </div>
  );
}

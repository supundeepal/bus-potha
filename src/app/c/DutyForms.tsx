"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { useFormAction } from "@/lib/useFormAction";
import { Field, FormError } from "@/components/ui/Field";
import { BigButton } from "@/components/ui/BigButton";
import { Card } from "@/components/ui/Card";
import type { ActionState } from "@/lib/form";
import type { Direction } from "@/lib/crew";
import { PlayIcon } from "@/components/icons";
import { formatLKR } from "@/lib/format";
import { closeDay, startDay, startTrip } from "./actions";

export function StartDayForm({ dutyId, lastOdo }: { dutyId: string; lastOdo: number | null }) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(startDay.bind(null, dutyId));
  return (
    <Card>
      <form onSubmit={onSubmit} className="space-y-3">
        <Field
          label={t("conductor.startOdo")}
          hint={lastOdo !== null ? t("conductor.lastOdo", { n: lastOdo }) : t("conductor.startOdoHint")}
          name="start_odometer"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          required
        />
        <FormError message={state?.error && t(state.error, state.vars)} />
        <BigButton type="submit" disabled={pending}>
          {pending ? t("common.loading") : t("conductor.startDay")}
        </BigButton>
      </form>
    </Card>
  );
}

export function StartTripButtons({
  dutyId,
  options,
  suggested,
}: {
  dutyId: string;
  options: { dir: Direction; label: string }[];
  suggested?: Direction;
}) {
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionState>();
  // Suggested direction (opposite of the last trip) goes first and is filled.
  const ordered = [...options.filter((o) => o.dir === suggested), ...options.filter((o) => o.dir !== suggested)];
  return (
    <Card>
      <h2 className="mb-3 text-lg font-bold">{t("conductor.startTripTitle")}</h2>
      <div className="space-y-3">
        {ordered.map((o, i) => (
          <BigButton
            key={o.dir}
            type="button"
            variant={i === 0 ? "primary" : "secondary"}
            disabled={pending}
            className={i === 0 ? "min-h-20 text-xl" : "min-h-14 text-lg"}
            onClick={() => startTransition(async () => setResult(await startTrip(dutyId, o.dir)))}
          >
            {i === 0 && <PlayIcon size={26} className="shrink-0" />}
            {pending ? t("common.loading") : o.label}
          </BigButton>
        ))}
      </div>
      <div className="mt-3">
        <FormError message={result?.error && t(result.error, result.vars)} />
      </div>
    </Card>
  );
}

export type CrewPayInput = { staffId: string; name: string; suggested: number };

export function CloseDayForm({
  dutyId,
  startOdo,
  pay,
  income,
  spent,
}: {
  dutyId: string;
  startOdo: number;
  /** Set when the conductor writes the wages taken from the collection. */
  pay?: CrewPayInput[];
  income: number;
  spent: number;
}) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(closeDay.bind(null, dutyId));
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries((pay ?? []).map((p) => [p.staffId, p.suggested > 0 ? String(p.suggested) : ""])),
  );
  const paid = Object.values(amounts).reduce((n, v) => n + (Number(v.replace(/,/g, "")) || 0), 0);
  return (
    <Card>
      <h2 className="mb-3 text-lg font-bold">{t("conductor.closeTitle")}</h2>
      <form
        onSubmit={(e) => {
          if (!confirm(t("conductor.closeConfirm"))) return e.preventDefault();
          onSubmit(e);
        }}
        className="space-y-3"
      >
        <Field
          label={t("conductor.endOdo")}
          hint={t("conductor.odoAt", { n: startOdo })}
          name="end_odometer"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          required
        />
        {pay && pay.length > 0 && (
          <fieldset className="space-y-3 rounded-xl bg-slate-50 p-3">
            <legend className="sr-only">{t("pay.crewTitle")}</legend>
            <p className="font-semibold">{t("pay.crewTitle")}</p>
            {pay.map((p) => (
              <Field
                key={p.staffId}
                label={p.name}
                name={`pay_${p.staffId}`}
                inputMode="decimal"
                autoComplete="off"
                value={amounts[p.staffId] ?? ""}
                onChange={(e) => setAmounts((a) => ({ ...a, [p.staffId]: e.target.value }))}
              />
            ))}
            <p className="text-sm text-slate-500">{t("pay.crewHint")}</p>
            <p className="flex items-baseline justify-between gap-2 border-t border-slate-200 pt-2">
              <span className="text-slate-700">{t("pay.handOver")}</span>
              <span className="whitespace-nowrap text-xl font-bold" data-testid="hand-over">
                {formatLKR(income - spent - paid)}
              </span>
            </p>
          </fieldset>
        )}
        <FormError message={state?.error && t(state.error, state.vars)} />
        <BigButton type="submit" variant="secondary" disabled={pending}>
          {pending ? t("common.loading") : t("conductor.closeDay")}
        </BigButton>
      </form>
    </Card>
  );
}

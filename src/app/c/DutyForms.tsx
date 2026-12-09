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

export function CloseDayForm({ dutyId, startOdo }: { dutyId: string; startOdo: number }) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(closeDay.bind(null, dutyId));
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
        <FormError message={state?.error && t(state.error, state.vars)} />
        <BigButton type="submit" variant="secondary" disabled={pending}>
          {pending ? t("common.loading") : t("conductor.closeDay")}
        </BigButton>
      </form>
    </Card>
  );
}

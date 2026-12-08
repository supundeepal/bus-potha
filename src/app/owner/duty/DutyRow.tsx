"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { Badge } from "@/components/ui/Card";
import { FormError, FormSuccess, SelectField } from "@/components/ui/Field";
import { useFormAction } from "@/lib/useFormAction";
import type { Bus, DutyDay, Route, Staff } from "@/lib/types";
import type { ActionState } from "@/lib/form";
import { reopenDuty, saveDuty } from "./actions";

type Opt = { value: string; label: string };

export function DutyRow({
  bus,
  date,
  duty,
  routes,
  drivers,
  conductors,
}: {
  bus: Bus;
  date: string;
  duty?: DutyDay;
  routes: Route[];
  drivers: Staff[];
  conductors: Staff[];
}) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(saveDuty.bind(null, bus.id, date));
  const toOpts = (list: Staff[]): Opt[] => list.map((s) => ({ value: s.id, label: s.full_name }));
  const closed = duty?.status === "closed";
  const [reopening, startReopen] = useTransition();
  const [reopenState, setReopenState] = useState<ActionState>();
  const status = duty
    ? { planned: t("duty.statusPlanned"), active: t("duty.statusActive"), closed: t("duty.statusClosed") }[duty.status]
    : t("duty.notAssigned");

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-lg font-bold tracking-wide">
          {bus.reg_no} {bus.nickname && <span className="text-base font-normal text-slate-600">· {bus.nickname}</span>}
        </p>
        <Badge tone={!duty ? "amber" : duty.status === "active" ? "green" : "slate"}>{status}</Badge>
      </div>
      {/* key: reset selects when the saved duty changes (e.g. after "same as yesterday") */}
      <div key={duty ? `${duty.id}-${duty.driver_id}-${duty.conductor_id}-${duty.route_id}` : "none"} className="grid gap-3 sm:grid-cols-3">
        <SelectField
          label={t("duty.conductor")}
          name="conductor_id"
          defaultValue={duty?.conductor_id ?? ""}
          placeholder={t("duty.noOne")}
          options={toOpts(conductors)}
          disabled={closed}
        />
        <SelectField
          label={t("duty.driver")}
          name="driver_id"
          defaultValue={duty?.driver_id ?? ""}
          placeholder={t("duty.noOne")}
          options={toOpts(drivers)}
          disabled={closed}
        />
        <SelectField
          label={t("duty.route")}
          name="route_id"
          defaultValue={duty?.route_id ?? bus.default_route_id ?? ""}
          placeholder={t("common.select")}
          options={routes.map((r) => ({ value: r.id, label: (r.route_no ? r.route_no + " · " : "") + r.name }))}
          disabled={closed}
        />
      </div>
      {!closed && (
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 w-full rounded-xl bg-brand text-[17px] font-semibold text-white active:bg-brand-dark disabled:opacity-50"
        >
          {pending ? t("common.loading") : t("common.save")}
        </button>
      )}
      {closed && duty && (
        <button
          type="button"
          disabled={reopening}
          onClick={() => {
            if (confirm(t("duty.reopenConfirm"))) startReopen(async () => setReopenState(await reopenDuty(duty.id)));
          }}
          className="min-h-12 w-full rounded-xl border-2 border-brand bg-white text-[17px] font-semibold text-brand disabled:opacity-50"
        >
          {reopening ? t("common.loading") : t("duty.reopen")}
        </button>
      )}
      <FormError message={(state?.error && t(state.error)) || (reopenState?.error && t(reopenState.error))} />
      {!pending && <FormSuccess message={(state?.message && t(state.message)) || (reopenState?.message && t(reopenState.message))} />}
    </form>
  );
}

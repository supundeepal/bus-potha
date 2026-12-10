"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { Field, FormError, SelectField } from "@/components/ui/Field";
import { FormActions } from "@/components/ui/FormActions";
import { useFormAction } from "@/lib/useFormAction";
import { PAYMENT_KINDS, type Payment, type PaymentKind } from "@/lib/pay";
import type { ActionState } from "@/lib/form";
import { deletePayment } from "./actions";

type StaffOpt = { id: string; name: string; defaultBusId: string | null };

export function PayForm({
  action,
  payment,
  staff,
  buses,
  defaultStaffId,
  defaultDate,
  advances,
  cancelHref,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  payment?: Payment;
  staff: StaffOpt[];
  buses: { id: string; label: string }[];
  defaultStaffId?: string;
  defaultDate: string;
  advances: boolean;
  cancelHref: string;
}) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(action);
  const [staffId, setStaffId] = useState(payment?.staff_id ?? defaultStaffId ?? "");
  const [kind, setKind] = useState<PaymentKind>(payment?.kind ?? "wage");
  const [busId, setBusId] = useState(
    payment ? (payment.bus_id ?? "") : (staff.find((s) => s.id === staffId)?.defaultBusId ?? ""),
  );
  const [deleting, startDelete] = useTransition();
  const [deleteState, setDeleteState] = useState<ActionState>();
  // With advances switched off only wages are offered (an old advance being edited still shows its type).
  const kinds = advances || (payment && payment.kind !== "wage") ? PAYMENT_KINDS : (["wage"] as PaymentKind[]);
  const costKind = kind === "wage" || kind === "bonus";

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <SelectField
        label={t("pay.staff")}
        name="staff_id"
        value={staffId}
        onChange={(e) => {
          setStaffId(e.target.value);
          if (!payment) setBusId(staff.find((s) => s.id === e.target.value)?.defaultBusId ?? "");
        }}
        placeholder={t("common.select")}
        options={staff.map((s) => ({ value: s.id, label: s.name }))}
        required
      />

      {kinds.length > 1 ? (
        <fieldset>
          <legend className="mb-1 text-[15px] font-medium text-slate-800">{t("pay.kind")}</legend>
          <div role="radiogroup" className="grid grid-cols-2 gap-2">
            {kinds.map((k) => (
              <label
                key={k}
                role="radio"
                aria-checked={kind === k}
                className={`flex min-h-14 cursor-pointer items-center justify-center rounded-xl border-2 px-2 text-center font-semibold ${
                  kind === k ? "border-brand bg-brand-light text-brand" : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
                {t(`payKind.${k}`)}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <input type="hidden" name="kind" value="wage" />
      )}

      <Field
        label={t("pay.amount")}
        name="amount"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={payment ? String(Number(payment.amount)) : ""}
        required
      />
      <Field label={t("pay.date")} name="pay_date" type="date" defaultValue={payment?.pay_date ?? defaultDate} required />
      {costKind ? (
        <SelectField
          label={t("pay.bus")}
          hint={t("pay.busHint")}
          name="bus_id"
          value={busId}
          onChange={(e) => setBusId(e.target.value)}
          placeholder="—"
          options={buses.map((b) => ({ value: b.id, label: b.label }))}
        />
      ) : (
        <input type="hidden" name="bus_id" value="" />
      )}
      <Field label={t("pay.note")} name="note" autoComplete="off" defaultValue={payment?.note ?? ""} />

      <FormError message={(state?.error && t(state.error)) || (deleteState?.error && t(deleteState.error))} />
      <FormActions pending={pending} cancelHref={cancelHref} />

      {payment && (
        <button
          type="button"
          disabled={deleting}
          onClick={() => {
            if (confirm(t("pay.deleteConfirm"))) startDelete(async () => setDeleteState(await deletePayment(payment.id)));
          }}
          className="min-h-12 w-full rounded-xl font-semibold text-red-700 active:bg-red-50 disabled:opacity-50"
        >
          {deleting ? t("common.loading") : t("pay.delete")}
        </button>
      )}
    </form>
  );
}

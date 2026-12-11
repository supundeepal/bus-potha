"use client";

import { useRef, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { CheckField, Field, FormError, FormSuccess } from "@/components/ui/Field";
import type { PaySettings } from "@/lib/pay";
import { useFormAction } from "@/lib/useFormAction";
import type { FareValue } from "@/lib/types";
import { addFare, removeFare, saveBusinessName, saveCrewSettings, savePaySettings } from "./actions";
import type { CrewSettings } from "@/lib/crew-settings";

export function BusinessNameForm({ name }: { name: string }) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(saveBusinessName);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Field label={t("settings.business")} name="name" defaultValue={name} required />
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 w-full rounded-xl bg-brand font-semibold text-white disabled:opacity-50"
      >
        {pending ? t("common.loading") : t("common.save")}
      </button>
      <FormError message={state?.error && t(state.error)} />
      {!pending && <FormSuccess message={state?.message && t(state.message)} />}
    </form>
  );
}

export function FareEditor({ fares }: { fares: FareValue[] }) {
  const { t } = useI18n();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, onSubmit, pending] = useFormAction(async (prev, fd) => {
    const res = await addFare(prev, fd);
    if (res?.ok) formRef.current?.reset();
    return res;
  });
  const [removing, startRemove] = useTransition();

  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-2">
        {fares.map((f) => (
          <li key={f.id} className="flex items-center gap-1 rounded-full bg-brand-light pl-4 text-lg font-bold text-brand">
            {Number(f.amount)}
            <button
              type="button"
              disabled={removing}
              onClick={() => startRemove(() => removeFare(f.id))}
              aria-label={`${t("common.remove")} ${Number(f.amount)}`}
              className="flex size-11 items-center justify-center rounded-full text-xl text-brand-dark active:bg-blue-200"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form ref={formRef} onSubmit={onSubmit} className="flex gap-2">
        <input
          name="amount"
          type="number"
          inputMode="numeric"
          min="1"
          required
          placeholder={t("settings.farePlaceholder")}
          aria-label={t("settings.fares")}
          className="min-h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-lg"
        />
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 shrink-0 rounded-xl bg-brand px-5 font-semibold text-white disabled:opacity-50"
        >
          {t("settings.addFare")}
        </button>
      </form>
      <FormError message={state?.error && t(state.error)} />
    </div>
  );
}

export function PaySettingsForm({ pay }: { pay: PaySettings }) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(savePaySettings);
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <CheckField name="crewTakesPay" label={t("settings.crewTakesPay")} hint={t("settings.crewTakesPayHint")} defaultChecked={pay.crewTakesPay} />
      <CheckField name="staffSeePay" label={t("settings.staffSeePay")} hint={t("settings.staffSeePayHint")} defaultChecked={pay.staffSeePay} />
      <CheckField name="advances" label={t("settings.advances")} hint={t("settings.advancesHint")} defaultChecked={pay.advances} />
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 w-full rounded-xl bg-brand font-semibold text-white disabled:opacity-50"
      >
        {pending ? t("common.loading") : t("common.save")}
      </button>
      <FormError message={state?.error && t(state.error)} />
      {!pending && <FormSuccess message={state?.message && t(state.message)} />}
    </form>
  );
}

export function CrewSettingsForm({ crew }: { crew: CrewSettings }) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(saveCrewSettings);
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <CheckField name="shared" label={t("settings.crewShared")} hint={t("settings.crewSharedHint")} defaultChecked={crew.shared} />
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 w-full rounded-xl bg-brand font-semibold text-white disabled:opacity-50"
      >
        {pending ? t("common.loading") : t("common.save")}
      </button>
      <FormError message={state?.error && t(state.error)} />
      {!pending && <FormSuccess message={state?.message && t(state.message)} />}
    </form>
  );
}

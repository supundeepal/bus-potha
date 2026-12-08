"use client";

import { useI18n } from "@/i18n/client";
import { CheckField, Field, FormError, SelectField } from "@/components/ui/Field";
import { FormActions } from "@/components/ui/FormActions";
import { BUS_EXPIRY_FIELDS, type Bus, type Route } from "@/lib/types";
import { useFormAction } from "@/lib/useFormAction";
import { saveBus } from "./actions";

export function BusForm({ bus, routes }: { bus?: Bus; routes: Route[] }) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(saveBus.bind(null, bus?.id ?? null));

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field
        label={t("bus.regNo")}
        hint={t("bus.regNoHint")}
        name="reg_no"
        autoCapitalize="characters"
        defaultValue={bus?.reg_no}
        required
      />
      <Field label={t("bus.nickname")} hint={t("bus.nicknameHint")} name="nickname" defaultValue={bus?.nickname ?? ""} />
      <SelectField
        label={t("bus.defaultRoute")}
        name="default_route_id"
        defaultValue={bus?.default_route_id ?? ""}
        placeholder={t("common.select")}
        options={routes.map((r) => ({ value: r.id, label: (r.route_no ? r.route_no + " · " : "") + r.name }))}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("bus.seats")} name="seats" type="number" inputMode="numeric" min="1" defaultValue={bus?.seats ?? ""} />
        <Field label={t("bus.permitNo")} name="permit_no" defaultValue={bus?.permit_no ?? ""} />
      </div>

      <fieldset className="space-y-3 rounded-2xl bg-white p-4">
        <legend className="px-1 text-lg font-semibold">{t("bus.expiriesTitle")}</legend>
        <p className="text-sm text-slate-500">{t("bus.expiriesHint")}</p>
        {BUS_EXPIRY_FIELDS.map(([name, label]) => (
          <Field key={name} label={t(label)} name={name} type="date" defaultValue={bus?.[name] ?? ""} />
        ))}
      </fieldset>

      {bus && <CheckField label={t("common.isActive")} name="active" defaultChecked={bus.active} />}
      <FormError message={state?.error && t(state.error)} />
      <FormActions pending={pending} cancelHref="/owner/buses" />
    </form>
  );
}

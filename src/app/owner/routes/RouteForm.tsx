"use client";

import { useI18n } from "@/i18n/client";
import { CheckField, Field, FormError } from "@/components/ui/Field";
import { FormActions } from "@/components/ui/FormActions";
import type { Route } from "@/lib/types";
import { useFormAction } from "@/lib/useFormAction";
import { saveRoute } from "./actions";

export function RouteForm({ route }: { route?: Route }) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(saveRoute.bind(null, route?.id ?? null));

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label={t("route.start")} name="start_point" defaultValue={route?.start_point} required />
      <Field label={t("route.end")} name="end_point" defaultValue={route?.end_point} required />
      <Field
        label={t("route.distance")}
        name="distance_km"
        type="number"
        inputMode="decimal"
        step="0.1"
        min="0.1"
        defaultValue={route?.distance_km}
        required
      />
      <Field label={t("route.routeNo")} hint={t("route.routeNoHint")} name="route_no" defaultValue={route?.route_no ?? ""} />
      <Field label={t("route.name")} hint={t("route.nameHint")} name="name" defaultValue={route?.name} />
      {route && <CheckField label={t("common.isActive")} name="active" defaultChecked={route.active} />}
      <FormError message={state?.error && t(state.error)} />
      <FormActions pending={pending} cancelHref="/owner/routes" />
    </form>
  );
}

"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { CheckField, Field, FormError, SelectField } from "@/components/ui/Field";
import { FormActions } from "@/components/ui/FormActions";
import { formatLkMobile } from "@/lib/phone";
import type { Bus, Staff, StaffRole } from "@/lib/types";
import { useFormAction } from "@/lib/useFormAction";
import { saveStaff } from "./actions";
import { PinCard } from "./PinCard";

export function StaffForm({ staff, buses }: { staff?: Staff; buses: Bus[] }) {
  const { t } = useI18n();
  const [state, onSubmit, pending] = useFormAction(saveStaff.bind(null, staff?.id ?? null));
  const [role, setRole] = useState<StaffRole>(staff?.role ?? "conductor");
  const [login, setLogin] = useState(true);

  if (state?.pin) return <PinCard {...state.pin} />;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset>
        <legend className="mb-1 text-[15px] font-medium text-slate-800">{t("staff.role")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["conductor", "driver"] as const).map((r) => (
            <label
              key={r}
              className={`flex min-h-14 cursor-pointer items-center justify-center rounded-xl border-2 text-lg font-semibold ${
                role === r ? "border-brand bg-brand-light text-brand" : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              <input
                type="radio"
                name="role"
                value={r}
                checked={role === r}
                onChange={() => setRole(r)}
                className="sr-only"
              />
              {t(`roles.${r}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <Field label={t("staff.fullName")} name="full_name" autoComplete="off" defaultValue={staff?.full_name} required />
      <Field
        label={t("staff.phone")}
        name="phone"
        type="tel"
        inputMode="tel"
        placeholder={t("auth.phonePlaceholder")}
        defaultValue={staff?.phone ? formatLkMobile(staff.phone) : ""}
        required={!staff && login}
      />
      {!staff && (
        <CheckField
          label={t("staff.createLogin")}
          hint={t("staff.createLoginHint")}
          name="create_login"
          checked={login}
          onChange={(e) => setLogin(e.target.checked)}
        />
      )}

      <SelectField
        label={t("staff.defaultBus")}
        name="default_bus_id"
        defaultValue={staff?.default_bus_id ?? ""}
        placeholder={t("common.select")}
        options={buses.map((b) => ({ value: b.id, label: b.reg_no + (b.nickname ? ` · ${b.nickname}` : "") }))}
      />
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label={t("staff.payType")}
          name="pay_type"
          defaultValue={staff?.pay_type ?? "daily"}
          options={[
            { value: "daily", label: t("staff.payDaily") },
            { value: "per_trip", label: t("staff.payPerTrip") },
            { value: "percent_of_income", label: t("staff.payPercent") },
            { value: "none", label: t("staff.payNone") },
          ]}
        />
        <Field
          label={t("staff.payRate")}
          hint={t("staff.payRateHint")}
          name="pay_rate"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          defaultValue={staff?.pay_rate ?? ""}
        />
      </div>
      <Field label={t("staff.nic")} name="nic" autoCapitalize="characters" defaultValue={staff?.nic ?? ""} />
      {role === "driver" && (
        <Field
          label={t("staff.licenceExpiry")}
          name="driving_licence_expiry"
          type="date"
          defaultValue={staff?.driving_licence_expiry ?? ""}
        />
      )}

      <FormError message={state?.error && t(state.error)} />
      <FormActions pending={pending} cancelHref="/owner/staff" />
    </form>
  );
}

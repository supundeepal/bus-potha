"use client";

import { useActionState } from "react";
import { createOrganization } from "@/lib/auth-actions";
import { useI18n } from "@/i18n/client";
import { BigButton } from "@/components/ui/BigButton";
import { Field, FormError } from "@/components/ui/Field";

export function CreateOrgForm() {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(createOrganization, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field
        label={t("auth.orgName")}
        hint={t("auth.orgNameHint")}
        name="org_name"
        defaultValue={state?.values?.org_name}
        required
      />
      <FormError message={state?.error && t(state.error)} />
      <BigButton type="submit" disabled={pending}>
        {pending ? t("common.loading") : t("auth.createOrgButton")}
      </BigButton>
    </form>
  );
}

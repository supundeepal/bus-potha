"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signupOwner } from "@/lib/auth-actions";
import { useI18n } from "@/i18n/client";
import { BigButton } from "@/components/ui/BigButton";
import { Field, FormError } from "@/components/ui/Field";

export function SignupForm() {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(signupOwner, undefined);
  const v = state?.values ?? {};

  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label={t("auth.fullName")} name="full_name" autoComplete="name" defaultValue={v.full_name} required />
      <Field
        label={t("auth.orgName")}
        hint={t("auth.orgNameHint")}
        name="org_name"
        autoComplete="organization"
        defaultValue={v.org_name}
        required
      />
      <Field
        label={t("auth.email")}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        defaultValue={v.email}
        required
      />
      <Field
        label={t("auth.password")}
        hint={t("auth.passwordHint")}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <Field
        label={t("auth.ownerPhone")}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder={t("auth.phonePlaceholder")}
        defaultValue={v.phone}
      />
      <FormError message={state?.error && t(state.error)} />
      <BigButton type="submit" disabled={pending}>
        {pending ? t("common.loading") : t("auth.signupButton")}
      </BigButton>
      <p className="text-center text-[15px] text-slate-600">
        {t("auth.haveAccount")}{" "}
        <Link href="/login" className="font-semibold text-brand underline">
          {t("auth.loginButton")}
        </Link>
      </p>
    </form>
  );
}

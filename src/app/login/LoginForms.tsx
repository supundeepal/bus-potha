"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { loginOwner, loginStaff } from "@/lib/auth-actions";
import { useI18n } from "@/i18n/client";
import { BigButton } from "@/components/ui/BigButton";
import { Field, FormError } from "@/components/ui/Field";

type Tab = "staff" | "owner";

export function LoginForms() {
  const { t } = useI18n();
  // Conductors are the most frequent users on small phones, so their tab comes first.
  const [tab, setTab] = useState<Tab>("staff");
  const [staffState, staffAction, staffPending] = useActionState(loginStaff, undefined);
  const [ownerState, ownerAction, ownerPending] = useActionState(loginOwner, undefined);

  const tabs: { id: Tab; label: string }[] = [
    { id: "staff", label: t("auth.staffTab") },
    { id: "owner", label: t("auth.ownerTab") },
  ];

  return (
    <div>
      <div role="tablist" className="grid grid-cols-2 rounded-2xl bg-slate-200 p-1">
        {tabs.map((x) => (
          <button
            key={x.id}
            role="tab"
            type="button"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={`min-h-12 rounded-xl px-2 text-[15px] font-semibold leading-tight ${
              tab === x.id ? "bg-white text-brand shadow-sm" : "text-slate-600"
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      {tab === "staff" ? (
        <form action={staffAction} className="mt-6 space-y-4" noValidate>
          <Field
            label={t("auth.phone")}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={t("auth.phonePlaceholder")}
            defaultValue={staffState?.values?.phone}
            required
          />
          <Field
            label={t("auth.pin")}
            hint={t("auth.pinHint")}
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            autoComplete="current-password"
            required
          />
          <FormError message={staffState?.error && t(staffState.error)} />
          <BigButton type="submit" disabled={staffPending}>
            {staffPending ? t("common.loading") : t("auth.loginButton")}
          </BigButton>
          <p className="text-center text-sm text-slate-500">{t("auth.staffForgotPin")}</p>
        </form>
      ) : (
        <form action={ownerAction} className="mt-6 space-y-4" noValidate>
          <Field
            label={t("auth.email")}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            defaultValue={ownerState?.values?.email}
            required
          />
          <Field label={t("auth.password")} name="password" type="password" autoComplete="current-password" required />
          <FormError message={ownerState?.error && t(ownerState.error)} />
          <BigButton type="submit" disabled={ownerPending}>
            {ownerPending ? t("common.loading") : t("auth.loginButton")}
          </BigButton>
          <p className="text-center text-[15px] text-slate-600">
            {t("auth.noAccount")}{" "}
            <Link href="/signup" className="font-semibold text-brand underline">
              {t("auth.signupLink")}
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}

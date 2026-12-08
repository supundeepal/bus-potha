"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { Badge } from "@/components/ui/Card";
import { FormError } from "@/components/ui/Field";
import type { ActionState } from "@/lib/form";
import { issuePin, setStaffActive } from "./actions";
import { PinCard } from "./PinCard";

/** Login (PIN) and in-service controls on the staff edit page. */
export function LoginPanel({ staffId, hasLogin, active }: { staffId: string; hasLogin: boolean; active: boolean }) {
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionState>();

  if (result?.pin) return <PinCard {...result.pin} />;

  const pinClick = () => {
    if (hasLogin && !confirm(t("staff.resetPinConfirm"))) return;
    startTransition(async () => setResult(await issuePin(staffId)));
  };
  const activeClick = () => {
    if (active && !confirm(t("staff.deactivateConfirm"))) return;
    startTransition(() => setStaffActive(staffId, !active));
  };

  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
      <p>
        <Badge tone={hasLogin ? "green" : "slate"}>{hasLogin ? t("staff.hasLogin") : t("staff.noLogin")}</Badge>
      </p>
      {active && (
        <button
          type="button"
          disabled={pending}
          onClick={pinClick}
          className="flex min-h-14 w-full items-center justify-center rounded-2xl border-2 border-brand text-lg font-semibold text-brand disabled:opacity-50"
        >
          {pending ? t("common.loading") : hasLogin ? t("staff.resetPin") : t("staff.addLogin")}
        </button>
      )}
      <FormError message={result?.error && t(result.error)} />
      <button
        type="button"
        disabled={pending}
        onClick={activeClick}
        className={`min-h-12 w-full rounded-2xl text-[15px] font-semibold disabled:opacity-50 ${
          active ? "text-red-700 active:bg-red-50" : "bg-brand text-white"
        }`}
      >
        {active ? t("staff.deactivate") : t("staff.reactivate")}
      </button>
    </div>
  );
}

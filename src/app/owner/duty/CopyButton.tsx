"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { FormError, FormSuccess } from "@/components/ui/Field";
import type { ActionState } from "@/lib/form";
import { copyPreviousDay } from "./actions";

export function CopyButton({ date }: { date: string }) {
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionState>();
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => setResult(await copyPreviousDay(date)))}
        className="min-h-12 w-full rounded-xl border-2 border-brand bg-white text-[17px] font-semibold text-brand disabled:opacity-50"
      >
        {pending ? t("common.loading") : t("duty.copyPrev")}
      </button>
      <FormError message={result?.error && t(result.error)} />
      <FormSuccess message={result?.message && t(result.message, result.vars)} />
    </div>
  );
}

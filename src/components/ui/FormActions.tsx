"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { BigButton } from "./BigButton";

/** Save + Cancel row at the bottom of an edit form. */
export function FormActions({ pending, cancelHref }: { pending: boolean; cancelHref: string }) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-3 pt-2">
      <Link
        href={cancelHref}
        className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-slate-300 bg-white text-lg font-semibold text-slate-700"
      >
        {t("common.cancel")}
      </Link>
      <BigButton type="submit" disabled={pending}>
        {pending ? t("common.loading") : t("common.save")}
      </BigButton>
    </div>
  );
}

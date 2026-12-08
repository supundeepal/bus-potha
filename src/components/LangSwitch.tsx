"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { useI18n } from "@/i18n/client";
import type { Locale } from "@/i18n/config";

const options: { value: Locale; label: string; short: string }[] = [
  { value: "si", label: "සිංහල", short: "සිංහල" },
  { value: "en", label: "English", short: "EN" },
];

/**
 * Language switch. `compact` = one small button that switches to the other
 * language (for the crowded app header on small phones).
 */
export function LangSwitch({ compact = false }: { compact?: boolean }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const change = (value: Locale) =>
    startTransition(async () => {
      await setLocale(value);
      router.refresh();
    });

  if (compact) {
    const other = options.find((o) => o.value !== locale)!;
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() => change(other.value)}
        aria-label={`${t("common.language")}: ${other.label}`}
        lang={other.value}
        className="min-h-10 min-w-10 rounded-full border border-white/40 px-2 text-sm font-semibold active:bg-white/10"
      >
        {other.short}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={t("common.language")}
      className="inline-flex rounded-full border border-slate-300 bg-white p-1 text-sm"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={pending}
          aria-pressed={locale === o.value}
          onClick={() => change(o.value)}
          className={`min-h-9 rounded-full px-4 font-medium transition-colors ${
            locale === o.value ? "bg-brand text-white" : "text-slate-700 active:bg-slate-100"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

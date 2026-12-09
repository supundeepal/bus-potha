"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { BigButton } from "@/components/ui/BigButton";
import { formatLkMobile } from "@/lib/phone";

/** Shows a new PIN once, with WhatsApp / SMS buttons to send it to the staff member. */
export function PinCard({ name, phone, pin }: { name: string; phone: string; pin: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const url = typeof window !== "undefined" ? window.location.origin + "/login" : "";
  const message = t("staff.pinMessage", { url, phone: formatLkMobile(phone), pin });

  return (
    <div className="space-y-4 rounded-2xl border-2 border-brand bg-white p-5 shadow">
      <h2 className="text-xl font-bold">{t("staff.pinTitle", { name })}</h2>
      <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
        <span className="text-slate-600">{t("staff.pinPhone")}</span>
        <span className="font-semibold">{formatLkMobile(phone)}</span>
      </div>
      <p className="rounded-xl bg-brand-light py-4 text-center font-mono text-5xl font-bold tracking-[0.3em] text-brand">
        {pin}
      </p>
      <p className="text-[15px] text-amber-800">{t("staff.pinNote")}</p>
      <div className="grid grid-cols-2 gap-3">
        <a
          href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-14 items-center justify-center rounded-2xl bg-[#25D366] px-3 text-center font-semibold text-white"
        >
          {t("staff.sendWhatsApp")}
        </a>
        <a
          href={`sms:+${phone}?body=${encodeURIComponent(message)}`}
          className="flex min-h-14 items-center justify-center rounded-2xl bg-slate-700 px-3 text-center font-semibold text-white"
        >
          {t("staff.sendSms")}
        </a>
      </div>
      <BigButton
        type="button"
        variant="secondary"
        onClick={() => {
          router.push("/owner/staff");
          router.refresh();
        }}
      >
        {t("staff.done")}
      </BigButton>
    </div>
  );
}

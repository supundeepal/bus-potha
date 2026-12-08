"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { FormError, FormSuccess } from "@/components/ui/Field";
import { BigButton } from "@/components/ui/BigButton";
import { Card } from "@/components/ui/Card";
import { formatLKR } from "@/lib/format";
import type { ActionState } from "@/lib/form";
import { cancelTrip, saveTrip } from "../../actions";

export type TicketRow = { key: string; fare: number; start: string; end: string };

const num = (v: string) => {
  const s = v.replace(/[,\s]/g, "");
  return s === "" ? null : Number(s);
};

/** Tickets sold in one book row, or null while the numbers are incomplete / wrong. */
function sold(r: TicketRow): number | null {
  const a = num(r.start);
  const b = num(r.end);
  if (a === null || !Number.isInteger(a)) return null;
  if (b === null) return 0;
  if (!Number.isInteger(b) || b < a) return null;
  return b - a;
}

const inputClass =
  "block min-h-14 w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-xl font-semibold tabular-nums outline-none focus:border-brand";

export function TripForm({
  tripId,
  running,
  initialRows,
  initialCash,
  initialNotes,
  photos,
}: {
  tripId: string;
  running: boolean;
  initialRows: TicketRow[];
  initialCash: string;
  initialNotes: string;
  photos: React.ReactNode;
}) {
  const { t } = useI18n();
  const [rows, setRows] = useState(initialRows);
  const [cash, setCash] = useState(initialCash);
  const [notes, setNotes] = useState(initialNotes);
  const [result, setResult] = useState<ActionState>();
  const [pending, startTransition] = useTransition();

  const ticketTotal = rows.reduce((s, r) => s + (sold(r) ?? 0) * r.fare, 0);
  const total = ticketTotal + (num(cash) ?? 0);
  const fares = [...new Set(rows.map((r) => r.fare))];

  const update = (key: string, field: "start" | "end", value: string) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value.replace(/[^\d]/g, "") } : r)));
  const addBook = (fare: number) =>
    setRows((rs) => {
      const lastIdx = rs.findLastIndex((r) => r.fare === fare);
      const next = [...rs];
      next.splice(lastIdx + 1, 0, { key: `${fare}-${Date.now()}`, fare, start: "", end: "" });
      return next;
    });
  const removeRow = (key: string) => setRows((rs) => rs.filter((r) => r.key !== key));

  const submit = (finish: boolean) => {
    if (finish && !confirm(t("trip.endConfirm", { amount: formatLKR(total) }))) return;
    setResult(undefined);
    startTransition(async () => {
      setResult(await saveTrip(tripId, { rows, cash, notes }, finish));
    });
  };

  return (
    <div className="space-y-4 pb-28">
      <Card>
        <h2 className="text-lg font-bold">{t("trip.tickets")}</h2>
        <p className="mb-3 text-sm text-slate-500">{t("trip.ticketsHint")}</p>
        <div className="mb-1 grid grid-cols-[4.5rem_1fr_1fr] gap-2 text-sm font-medium text-slate-600">
          <span />
          <span>{t("trip.startSerial")}</span>
          <span>{t("trip.endSerial")}</span>
        </div>
        <div className="space-y-4">
          {fares.map((fare) => {
            const fareRows = rows.filter((r) => r.fare === fare);
            return (
              <div key={fare} className="space-y-2 border-t border-slate-100 pt-3 first:border-0 first:pt-0">
                {fareRows.map((r, i) => {
                  const n = sold(r);
                  const bad = n === null && r.start !== "" && r.end !== "";
                  return (
                    <div key={r.key}>
                      <div className="grid grid-cols-[4.5rem_1fr_1fr] items-center gap-2">
                        {i === 0 ? (
                          <span className="rounded-xl bg-brand-light py-3 text-center text-lg font-bold text-brand">{fare}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => removeRow(r.key)}
                            className="min-h-12 rounded-xl text-sm text-red-700"
                            aria-label={t("common.remove")}
                          >
                            ✕
                          </button>
                        )}
                        <input
                          aria-label={`${fare} ${t("trip.startSerial")}`}
                          inputMode="numeric"
                          autoComplete="off"
                          className={inputClass}
                          value={r.start}
                          onChange={(e) => update(r.key, "start", e.target.value)}
                        />
                        <input
                          aria-label={`${fare} ${t("trip.endSerial")}`}
                          inputMode="numeric"
                          autoComplete="off"
                          className={`${inputClass} ${bad ? "border-red-500" : ""}`}
                          value={r.end}
                          onChange={(e) => update(r.key, "end", e.target.value)}
                        />
                      </div>
                      {n !== null && n > 0 && (
                        <p className="mt-1 text-right text-sm text-slate-600">
                          {t("trip.sold", { n })} × {fare} = <b className="text-slate-900">{formatLKR(n * fare)}</b>
                        </p>
                      )}
                    </div>
                  );
                })}
                <button type="button" onClick={() => addBook(fare)} className="min-h-10 text-sm font-medium text-brand">
                  {t("trip.bookChanged")}
                </button>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-[15px] font-medium text-slate-800">{t("trip.cashNoTicket")}</span>
          <input
            inputMode="decimal"
            autoComplete="off"
            className={inputClass}
            value={cash}
            onChange={(e) => setCash(e.target.value.replace(/[^\d.]/g, ""))}
          />
          <span className="mt-1 block text-sm text-slate-500">{t("trip.cashNoTicketHint")}</span>
        </label>
        <label className="block">
          <span className="mb-1 block text-[15px] font-medium text-slate-800">
            {t("trip.notes")} <span className="font-normal text-slate-500">{t("common.optional")}</span>
          </span>
          <textarea
            rows={2}
            className="block w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-lg outline-none focus:border-brand"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </Card>

      {photos}

      <FormError message={result?.error && t(result.error, result.vars)} />
      <FormSuccess message={result?.message && t(result.message, result.vars)} />

      <BigButton type="button" variant="secondary" disabled={pending} onClick={() => submit(false)}>
        {pending ? t("common.loading") : t("common.save")}
      </BigButton>

      {running && (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm(t("trip.cancelConfirm"))) startTransition(async () => setResult(await cancelTrip(tripId)));
          }}
          className="block min-h-12 w-full text-center font-medium text-red-700"
        >
          {t("trip.cancelTrip")}
        </button>
      )}

      {/* Total and the main action stay on screen while scrolling */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-2 items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm text-slate-500">{t("trip.total")}</p>
            <p className="whitespace-nowrap text-2xl font-bold text-brand" data-testid="trip-total">
              {formatLKR(total)}
            </p>
          </div>
          <BigButton type="button" disabled={pending} className="px-2 text-base" onClick={() => submit(running)}>
            {pending ? t("common.loading") : running ? t("trip.endTrip") : t("common.save")}
          </BigButton>
        </div>
      </div>
    </div>
  );
}

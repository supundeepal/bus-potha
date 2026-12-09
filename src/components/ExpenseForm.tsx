"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { Field, FormError, SelectField } from "@/components/ui/Field";
import { BigButton } from "@/components/ui/BigButton";
import { Card } from "@/components/ui/Card";
import { removePhoto, uploadPhoto } from "@/lib/upload";
import { CameraIcon, CATEGORY_ICONS } from "@/components/icons";
import type { ActionState } from "@/lib/form";

const ALL = ["fuel", "repair", "tyres", "service", "police", "parking", "food", "toll", "other"] as const;
type Category = (typeof ALL)[number];

export type ExpenseFormValues = {
  category: Category;
  amount: number;
  odometer: number | null;
  litres: number | null;
  note: string | null;
  receiptUrl: string | null;
  bus_id?: string;
  expense_date?: string;
};

/**
 * One expense form for conductors, drivers and owners.
 * The receipt photo is compressed and uploaded first; the action gets its path.
 */
export function ExpenseForm({
  orgId,
  action,
  deleteAction,
  cancelHref,
  expense,
  fuelOnly = false,
  buses,
  defaultBusId,
  defaultDate,
}: {
  orgId: string;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  deleteAction?: () => Promise<ActionState>;
  cancelHref: string;
  expense?: ExpenseFormValues;
  fuelOnly?: boolean;
  /** Owner only: choose the bus and date */
  buses?: { id: string; label: string }[];
  defaultBusId?: string;
  defaultDate?: string;
}) {
  const { t } = useI18n();
  const categories: readonly Category[] = fuelOnly ? ["fuel"] : ALL;
  const [category, setCategory] = useState<Category | "">(expense?.category ?? (fuelOnly ? "fuel" : ""));
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(expense?.receiptUrl ?? null);
  const [removed, setRemoved] = useState(false);
  const [state, setState] = useState<ActionState>();
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const isFuel = category === "fuel";

  function pickFile(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setRemoved(false);
    setPreview(URL.createObjectURL(f));
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("category", category);
    fd.delete("photo");
    if (removed) fd.set("remove_receipt", "1");
    setState(undefined);
    startTransition(async () => {
      let uploaded: string | null = null;
      try {
        if (file) {
          uploaded = await uploadPhoto("receipts", orgId, file);
          fd.set("receipt_path", uploaded);
        }
      } catch {
        setState({ error: "errors.generic" });
        return;
      }
      const result = await action(undefined, fd); // redirects on success
      if (result?.error && uploaded) await removePhoto("receipts", uploaded);
      setState(result);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {buses && (
        <Card className="space-y-4">
          <SelectField
            label={t("expense.bus")}
            name="bus_id"
            required
            defaultValue={expense?.bus_id ?? defaultBusId ?? buses[0]?.id}
            options={buses.map((b) => ({ value: b.id, label: b.label }))}
          />
          <Field label={t("expense.date")} name="expense_date" type="date" required defaultValue={expense?.expense_date ?? defaultDate} />
        </Card>
      )}

      <Card>
        <p className="mb-2 text-[15px] font-medium text-slate-800">{t("expense.category")}</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup">
          {categories.map((c) => {
            const Icon = CATEGORY_ICONS[c];
            const on = category === c;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setCategory(c)}
                className={`flex min-h-22 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 py-2 text-[14px] font-semibold leading-tight ${
                  on ? "border-accent bg-accent text-white shadow-md" : "border-slate-200 bg-white text-slate-800"
                }`}
              >
                <span className={`flex size-10 items-center justify-center rounded-xl ${on ? "bg-white/20" : "bg-accent-light text-accent-dark"}`}>
                  <Icon size={24} />
                </span>
                {t(`expenseCategory.${c}`)}
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-4">
        <Field
          label={t("expense.amount")}
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          required
          defaultValue={expense?.amount ?? ""}
        />
        {isFuel && (
          <>
            <Field
              label={t("expense.litres")}
              name="litres"
              inputMode="decimal"
              autoComplete="off"
              required
              defaultValue={expense?.litres ?? ""}
            />
            <Field
              label={t("expense.odometer")}
              hint={t("expense.odometerHint")}
              name="odometer"
              inputMode="numeric"
              autoComplete="off"
              required
              defaultValue={expense?.odometer ?? ""}
            />
          </>
        )}
        <Field
          label={`${t("expense.note")} ${t("common.optional")}`}
          name="note"
          autoComplete="off"
          defaultValue={expense?.note ?? ""}
        />
      </Card>

      <Card>
        <p className="text-[15px] font-medium text-slate-800">{t("expense.receipt")}</p>
        <p className="mb-3 text-sm text-slate-500">{t("expense.receiptHint")}</p>
        {preview && !removed && (
          <div className="mb-3 flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview / signed private URL */}
            <img src={preview} alt="" className="size-24 rounded-xl object-cover" />
            <button
              type="button"
              onClick={() => {
                setRemoved(true);
                setFile(null);
              }}
              className="min-h-11 text-sm font-medium text-red-700"
            >
              {t("expense.removePhoto")}
            </button>
          </div>
        )}
        <input
          ref={fileInput}
          type="file"
          name="photo"
          accept="image/*"
          capture="environment"
          className="hidden"
          data-testid="receipt-input"
          onChange={(e) => pickFile(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-navy text-lg font-semibold text-white active:bg-brand-dark"
        >
          <CameraIcon size={22} />
          {preview && !removed ? t("expense.changePhoto") : t("expense.takePhoto")}
        </button>
      </Card>

      <FormError message={state?.error && t(state.error, state.vars)} />

      <div className="grid grid-cols-2 gap-3">
        <Link
          href={cancelHref}
          className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-slate-300 bg-white text-lg font-semibold text-slate-700"
        >
          {t("common.cancel")}
        </Link>
        <BigButton type="submit" disabled={pending || !category}>
          {pending ? t("common.loading") : t("common.save")}
        </BigButton>
      </div>

      {deleteAction && (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm(t("expense.deleteConfirm"))) startTransition(async () => setState(await deleteAction()));
          }}
          className="block min-h-12 w-full text-center font-medium text-red-700"
        >
          {t("expense.delete")}
        </button>
      )}
    </form>
  );
}

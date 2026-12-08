import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import { ExpenseForm } from "@/components/ExpenseForm";
import { receiptUrls, type Expense } from "@/lib/expenses";
import { deleteOwnerExpense, saveOwnerExpense } from "../actions";

export default async function EditOwnerExpense({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const [{ data }, { data: buses }] = await Promise.all([
    supabase.from("expenses").select("*").eq("id", id).eq("org_id", owner.orgId).maybeSingle(),
    supabase.from("buses").select("id, reg_no, nickname").eq("org_id", owner.orgId).order("reg_no"),
  ]);
  const expense = data as Expense | null;
  if (!expense) notFound();
  const urls = await receiptUrls([expense.receipt_path]);
  return (
    <>
      <PageTitle title={t("expense.edit")} />
      <ExpenseForm
        orgId={owner.orgId}
        action={saveOwnerExpense.bind(null, expense.id)}
        deleteAction={deleteOwnerExpense.bind(null, expense.id)}
        cancelHref={`/owner/expenses?date=${expense.expense_date}`}
        buses={(buses ?? []).map((b) => ({ id: b.id, label: b.nickname ? `${b.reg_no} · ${b.nickname}` : b.reg_no }))}
        expense={{
          category: expense.category,
          amount: Number(expense.amount),
          odometer: expense.odometer,
          litres: expense.litres === null ? null : Number(expense.litres),
          note: expense.note,
          receiptUrl: expense.receipt_path ? (urls[expense.receipt_path] ?? null) : null,
          bus_id: expense.bus_id,
          expense_date: expense.expense_date,
        }}
      />
    </>
  );
}

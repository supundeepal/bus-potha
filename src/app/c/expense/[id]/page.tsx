import { notFound, redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { canAddExpense, fuelOnlyFor, getCrewShared, getMyOpenDuties } from "@/lib/crew";
import { receiptUrls, type Expense } from "@/lib/expenses";
import { ExpenseForm } from "@/components/ExpenseForm";
import { deleteCrewExpense, saveCrewExpense } from "../../expense-actions";

export default async function EditCrewExpense({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("expenses").select("*").eq("id", id).maybeSingle();
  const expense = data as Expense | null;
  if (!expense) notFound();
  const { me, duties } = await getMyOpenDuties();
  const duty = duties.find((d) => d.bus_id === expense.bus_id && d.duty_date === expense.expense_date);
  if (!duty || !canAddExpense(me, duty)) redirect("/c");
  const t = await getT();
  const urls = await receiptUrls([expense.receipt_path]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("expense.edit")}</h1>
      <ExpenseForm
        orgId={duty.org_id}
        action={saveCrewExpense.bind(null, duty.id, expense.id)}
        deleteAction={deleteCrewExpense.bind(null, expense.id)}
        cancelHref="/c"
        fuelOnly={fuelOnlyFor(me, duty, await getCrewShared(duty.org_id))}
        expense={{
          category: expense.category,
          amount: Number(expense.amount),
          odometer: expense.odometer,
          litres: expense.litres === null ? null : Number(expense.litres),
          note: expense.note,
          receiptUrl: expense.receipt_path ? (urls[expense.receipt_path] ?? null) : null,
        }}
      />
    </div>
  );
}

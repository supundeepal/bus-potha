import { redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { canAddExpense, fuelOnlyFor, getCrewShared, getMyDuty } from "@/lib/crew";
import { ExpenseForm } from "@/components/ExpenseForm";
import { saveCrewExpense } from "../../expense-actions";

export default async function NewCrewExpense({ searchParams }: { searchParams: Promise<{ duty?: string }> }) {
  const { duty: dutyId } = await searchParams;
  if (!dutyId) redirect("/c");
  const { me, duty } = await getMyDuty(dutyId);
  if (!duty || !canAddExpense(me, duty)) redirect("/c");
  const t = await getT();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("expense.new")}</h1>
      <ExpenseForm
        orgId={duty.org_id}
        action={saveCrewExpense.bind(null, duty.id, null)}
        cancelHref="/c"
        fuelOnly={fuelOnlyFor(me, duty, await getCrewShared(duty.org_id))}
      />
    </div>
  );
}

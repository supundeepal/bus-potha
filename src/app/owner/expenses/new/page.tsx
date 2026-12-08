import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import { ExpenseForm } from "@/components/ExpenseForm";
import { isIsoDate } from "@/lib/dates";
import { todayLK } from "@/lib/format";
import { saveOwnerExpense } from "../actions";

export default async function NewOwnerExpense({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const sp = await searchParams;
  const date = isIsoDate(sp.date) ? sp.date : todayLK();
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const { data: buses } = await supabase
    .from("buses")
    .select("id, reg_no, nickname")
    .eq("org_id", owner.orgId)
    .eq("active", true)
    .order("reg_no");
  return (
    <>
      <PageTitle title={t("expense.new")} />
      <ExpenseForm
        orgId={owner.orgId}
        action={saveOwnerExpense.bind(null, null)}
        cancelHref={`/owner/expenses?date=${date}`}
        buses={(buses ?? []).map((b) => ({ id: b.id, label: b.nickname ? `${b.reg_no} · ${b.nickname}` : b.reg_no }))}
        defaultDate={date}
      />
    </>
  );
}

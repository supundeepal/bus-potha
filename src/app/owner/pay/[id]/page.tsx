import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import type { Payment } from "@/lib/pay";
import { savePayment } from "../actions";
import { payFormOptions } from "../options";
import { PayForm } from "../PayForm";

export default async function EditPayment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase.from("staff_payments").select("*").eq("id", id).eq("org_id", owner.orgId).maybeSingle();
  if (!data) notFound();
  const payment = data as Payment;
  const { staff, buses, settings } = await payFormOptions(owner.orgId, payment.staff_id);
  return (
    <>
      <PageTitle title={t("pay.editTitle")} />
      <PayForm
        action={savePayment.bind(null, payment.id)}
        payment={payment}
        staff={staff}
        buses={buses}
        defaultDate={payment.pay_date}
        advances={settings.advances}
        cancelHref={`/owner/pay?m=${payment.pay_date.slice(0, 7)}`}
      />
    </>
  );
}

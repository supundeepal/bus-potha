import { requireOwner } from "@/lib/auth";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import { todayLK } from "@/lib/format";
import { savePayment } from "../actions";
import { payFormOptions } from "../options";
import { PayForm } from "../PayForm";

export default async function NewPayment({ searchParams }: { searchParams: Promise<{ staff?: string }> }) {
  const sp = await searchParams;
  const owner = await requireOwner();
  const t = await getT();
  const { staff, buses, settings } = await payFormOptions(owner.orgId);
  return (
    <>
      <PageTitle title={t("pay.newTitle")} />
      <PayForm
        action={savePayment.bind(null, null)}
        staff={staff}
        buses={buses}
        defaultStaffId={staff.some((s) => s.id === sp.staff) ? sp.staff : undefined}
        defaultDate={todayLK()}
        advances={settings.advances}
        cancelHref="/owner/pay"
      />
    </>
  );
}

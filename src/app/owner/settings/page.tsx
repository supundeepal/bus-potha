import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { Card, PageTitle } from "@/components/ui/Card";
import type { FareValue } from "@/lib/types";
import { BusinessNameForm, FareEditor } from "./SettingsForms";

export default async function SettingsPage() {
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase
    .from("fare_values")
    .select("*")
    .eq("org_id", owner.orgId)
    .eq("active", true)
    .order("amount");

  return (
    <>
      <PageTitle title={t("settings.title")} />
      <div className="space-y-4">
        <Card>
          <h2 className="mb-1 text-lg font-semibold">{t("settings.fares")}</h2>
          <p className="mb-3 text-sm text-slate-600">{t("settings.faresHint")}</p>
          <FareEditor fares={(data ?? []) as FareValue[]} />
        </Card>
        <Card>
          <BusinessNameForm name={owner.orgName} />
        </Card>
      </div>
    </>
  );
}

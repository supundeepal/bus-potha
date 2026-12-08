import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import type { Route } from "@/lib/types";
import { BusForm } from "../BusForm";

export default async function NewBusPage() {
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const { data: routes } = await supabase.from("routes").select("*").eq("org_id", owner.orgId).eq("active", true).order("name");
  return (
    <>
      <PageTitle title={t("bus.new")} />
      <BusForm routes={(routes ?? []) as Route[]} />
    </>
  );
}

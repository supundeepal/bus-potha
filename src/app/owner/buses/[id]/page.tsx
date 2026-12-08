import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import type { Bus, Route } from "@/lib/types";
import { BusForm } from "../BusForm";

export default async function EditBusPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const [{ data: bus }, { data: routes }] = await Promise.all([
    supabase.from("buses").select("*").eq("id", id).eq("org_id", owner.orgId).maybeSingle(),
    supabase.from("routes").select("*").eq("org_id", owner.orgId).order("name"),
  ]);
  if (!bus) notFound();

  return (
    <>
      <PageTitle title={t("bus.edit")} />
      <BusForm bus={bus as Bus} routes={(routes ?? []) as Route[]} />
    </>
  );
}

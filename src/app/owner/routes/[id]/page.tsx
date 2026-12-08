import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import type { Route } from "@/lib/types";
import { RouteForm } from "../RouteForm";

export default async function EditRoutePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase.from("routes").select("*").eq("id", id).eq("org_id", owner.orgId).maybeSingle();
  if (!data) notFound();

  return (
    <>
      <PageTitle title={t("route.edit")} />
      <RouteForm route={data as Route} />
    </>
  );
}

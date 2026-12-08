import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import type { Bus } from "@/lib/types";
import { StaffForm } from "../StaffForm";

export default async function NewStaffPage() {
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const { data: buses } = await supabase.from("buses").select("*").eq("org_id", owner.orgId).eq("active", true).order("reg_no");
  return (
    <>
      <PageTitle title={t("staff.new")} />
      <StaffForm buses={(buses ?? []) as Bus[]} />
    </>
  );
}

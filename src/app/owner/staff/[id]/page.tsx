import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "@/components/icons";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import type { Bus, Staff } from "@/lib/types";
import { StaffForm } from "../StaffForm";
import { LoginPanel } from "../LoginPanel";

export default async function EditStaffPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const [{ data }, { data: buses }] = await Promise.all([
    supabase.from("staff").select("*").eq("id", id).eq("org_id", owner.orgId).maybeSingle(),
    supabase.from("buses").select("*").eq("org_id", owner.orgId).eq("active", true).order("reg_no"),
  ]);
  if (!data) notFound();
  const staff = data as Staff;

  return (
    <>
      <PageTitle title={staff.full_name} />
      <div className="space-y-6">
        <LoginPanel staffId={staff.id} hasLogin={Boolean(staff.user_id)} active={staff.active} />
        <Link
          href={`/owner/pay?staff=${staff.id}`}
          className="flex min-h-14 items-center justify-between rounded-2xl bg-white px-4 font-semibold shadow-sm active:bg-slate-50"
        >
          {t("pay.staffLink")}
          <ChevronRight size={22} className="text-slate-400" />
        </Link>
        <section>
          <h2 className="mb-3 text-lg font-semibold">{t("staff.edit")}</h2>
          <StaffForm staff={staff} buses={(buses ?? []) as Bus[]} />
        </section>
      </div>
    </>
  );
}

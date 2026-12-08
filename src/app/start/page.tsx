import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { STAFF_EMAIL_DOMAIN } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "@/components/AuthShell";
import { BigButton } from "@/components/ui/BigButton";
import { logout } from "@/lib/auth-actions";
import { getT } from "@/i18n/server";
import { CreateOrgForm } from "./CreateOrgForm";

/** After login: send each user to the right area for their role. */
export default async function StartPage() {
  const ctx = await getSessionContext();
  if (!ctx.userId) redirect("/login");
  if (ctx.owner) redirect("/owner");
  if (ctx.staff.length > 0) redirect("/c");

  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const isStaffAccount = data.user?.email?.endsWith("@" + STAFF_EMAIL_DOMAIN);

  // A staff login whose staff record was removed or deactivated
  if (isStaffAccount) {
    return (
      <AuthShell title={t("app.name")}>
        <p className="rounded-2xl bg-white p-4 text-slate-700 shadow-sm">{t("auth.noRole")}</p>
        <form action={logout} className="mt-6">
          <BigButton type="submit" variant="secondary">
            {t("auth.logout")}
          </BigButton>
        </form>
      </AuthShell>
    );
  }

  // An owner whose signup stopped before the business was created
  return (
    <AuthShell title={t("auth.createOrgTitle")}>
      <CreateOrgForm />
    </AuthShell>
  );
}

import { AppHeader } from "@/components/AppHeader";
import { OwnerNav } from "@/components/OwnerNav";
import { requireOwner } from "@/lib/auth";
import { getT } from "@/i18n/server";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner();
  const t = await getT();
  return (
    <>
      <AppHeader title={owner.orgName} subtitle={t("roles.owner")} />
      <OwnerNav />
      <div className="md:pl-56">
        <main className="mx-auto max-w-3xl px-4 pb-28 pt-5 md:pb-12">{children}</main>
      </div>
    </>
  );
}

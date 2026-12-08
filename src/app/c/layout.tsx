import { AppHeader } from "@/components/AppHeader";
import { requireStaff } from "@/lib/auth";
import { getT } from "@/i18n/server";

/** Conductor / driver area (mobile first). */
export default async function CrewLayout({ children }: { children: React.ReactNode }) {
  const [me] = await requireStaff();
  const t = await getT();
  return (
    <>
      <AppHeader title={me.fullName} subtitle={`${t(`roles.${me.role}`)} · ${me.orgName}`} />
      <main className="mx-auto max-w-md px-4 py-5">{children}</main>
    </>
  );
}

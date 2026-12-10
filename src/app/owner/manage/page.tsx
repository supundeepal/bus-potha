import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import { BusIcon, ChevronRight, RouteIcon, SettingsIcon, UsersIcon, WalletIcon } from "@/components/icons";
import type { MessageKey } from "@/i18n/translate";

/** Phone hub for the setup pages (the bottom bar has room for only four tabs). */
export default async function ManagePage() {
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const count = (table: string) =>
    supabase.from(table).select("id", { count: "exact", head: true }).eq("org_id", owner.orgId).eq("active", true);
  const [buses, staff, routes] = await Promise.all([count("buses"), count("staff"), count("routes")]);
  const items: { href: string; label: MessageKey; Icon: typeof BusIcon; n?: number | null; tone: string }[] = [
    { href: "/owner/buses", label: "nav.buses", Icon: BusIcon, n: buses.count, tone: "bg-amber-100 text-amber-700" },
    { href: "/owner/staff", label: "nav.staff", Icon: UsersIcon, n: staff.count, tone: "bg-blue-100 text-blue-700" },
    { href: "/owner/pay", label: "nav.pay", Icon: WalletIcon, tone: "bg-orange-100 text-orange-700" },
    { href: "/owner/routes", label: "nav.routes", Icon: RouteIcon, n: routes.count, tone: "bg-emerald-100 text-emerald-700" },
    { href: "/owner/settings", label: "nav.settings", Icon: SettingsIcon, tone: "bg-slate-200 text-slate-700" },
  ];
  return (
    <>
      <PageTitle title={t("nav.manage")} />
      <ul className="space-y-3">
        {items.map((it) => (
          <li key={it.href}>
            <Link href={it.href} className="flex min-h-18 items-center gap-4 rounded-2xl bg-white p-4 shadow-sm active:bg-slate-50">
              <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${it.tone}`}>
                <it.Icon size={26} />
              </span>
              <span className="flex-1 text-lg font-semibold">{t(it.label)}</span>
              {it.n !== undefined && <span className="text-2xl font-bold text-brand-dark">{it.n ?? 0}</span>}
              <ChevronRight size={22} className="text-slate-400" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

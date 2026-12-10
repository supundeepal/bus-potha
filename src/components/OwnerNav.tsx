"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/translate";
import {
  BusIcon,
  CalendarIcon,
  GridIcon,
  HomeIcon,
  ReceiptIcon,
  RouteIcon,
  SettingsIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/icons";

type Item = { href: string; label: MessageKey; Icon: typeof HomeIcon; match?: string[] };

// Phone: 4 big tabs at the bottom (thumb reach). "Manage" opens buses / staff / routes / settings.
const bottom: Item[] = [
  { href: "/owner", label: "nav.dashboard", Icon: HomeIcon, match: ["/owner/day", "/owner/report"] },
  { href: "/owner/duty", label: "nav.duty", Icon: CalendarIcon },
  { href: "/owner/expenses", label: "nav.expenses", Icon: ReceiptIcon },
  {
    href: "/owner/manage",
    label: "nav.more",
    Icon: GridIcon,
    match: ["/owner/buses", "/owner/staff", "/owner/pay", "/owner/routes", "/owner/settings"],
  },
];

// Computer: everything in a sidebar.
const side: Item[] = [
  bottom[0],
  bottom[1],
  bottom[2],
  { href: "/owner/buses", label: "nav.buses", Icon: BusIcon },
  { href: "/owner/staff", label: "nav.staff", Icon: UsersIcon },
  { href: "/owner/pay", label: "nav.pay", Icon: WalletIcon },
  { href: "/owner/routes", label: "nav.routes", Icon: RouteIcon },
  { href: "/owner/settings", label: "nav.settings", Icon: SettingsIcon },
];

function isActive(path: string, it: Item) {
  if (it.href === "/owner") return path === "/owner" || (it.match ?? []).some((m) => path.startsWith(m));
  return path.startsWith(it.href) || (it.match ?? []).some((m) => path.startsWith(m));
}

export function OwnerNav() {
  const { t } = useI18n();
  const path = usePathname();
  return (
    <>
      <nav
        aria-label="menu"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {bottom.map((it) => {
            const active = isActive(path, it);
            return (
              <li key={it.href}>
                <Link
                  href={it.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-[13px] font-semibold leading-tight ${
                    active ? "text-brand" : "text-slate-500"
                  }`}
                >
                  <span className={`rounded-full px-4 py-1 ${active ? "bg-brand-light" : ""}`}>
                    <it.Icon size={24} />
                  </span>
                  <span className="truncate">{t(it.label)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav aria-label="menu" className="fixed bottom-0 left-0 top-[60px] z-10 hidden w-56 bg-navy p-3 md:block">
        <ul className="space-y-1">
          {side.map((it) => {
            const active = it.href === "/owner" ? isActive(path, it) : path.startsWith(it.href);
            return (
              <li key={it.href}>
                <Link
                  href={it.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${
                    active ? "bg-brand text-white" : "text-blue-100 hover:bg-white/10"
                  }`}
                >
                  <it.Icon size={20} />
                  {t(it.label)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/translate";

const items: { href: string; label: MessageKey }[] = [
  { href: "/owner", label: "nav.dashboard" },
  { href: "/owner/duty", label: "nav.duty" },
  { href: "/owner/expenses", label: "nav.expenses" },
  { href: "/owner/buses", label: "nav.buses" },
  { href: "/owner/staff", label: "nav.staff" },
  { href: "/owner/routes", label: "nav.routes" },
  { href: "/owner/settings", label: "nav.settings" },
];

/** Horizontally scrollable section tabs under the owner header. */
export function OwnerNav() {
  const { t } = useI18n();
  const path = usePathname();
  return (
    <nav className="sticky top-[60px] z-10 border-b border-slate-200 bg-white">
      <ul className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-2 py-2 [scrollbar-width:none]">
        {items.map((it) => {
          const active = it.href === "/owner" ? path === "/owner" : path.startsWith(it.href);
          return (
            <li key={it.href} className="shrink-0">
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-10 items-center rounded-full px-4 text-[15px] font-medium ${
                  active ? "bg-brand text-white" : "text-slate-700 active:bg-slate-100"
                }`}
              >
                {t(it.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

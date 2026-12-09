import { LangSwitch } from "@/components/LangSwitch";
import { Logo } from "@/components/icons";
import { logout } from "@/lib/auth-actions";
import { getT } from "@/i18n/server";

/** Top bar for logged-in screens: logo, business / person name, language switch, log out. */
export async function AppHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const t = await getT();
  return (
    <header className="sticky top-0 z-20 bg-navy text-white shadow-md">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5">
        <Logo size={40} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold leading-tight">{title}</p>
          {subtitle && <p className="truncate text-sm text-blue-200">{subtitle}</p>}
        </div>
        <LangSwitch compact />
        <form action={logout}>
          <button
            type="submit"
            className="min-h-10 rounded-full border border-white/40 px-3 text-sm font-medium active:bg-white/10"
          >
            {t("auth.logout")}
          </button>
        </form>
      </div>
    </header>
  );
}

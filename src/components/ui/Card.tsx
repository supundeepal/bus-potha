import Link from "next/link";

export function PageTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{title}</h1>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-white p-4 shadow-sm ${className}`}>{children}</section>;
}

/** A tappable row in a list that opens an edit page. */
export function ListLink({ href, children, muted = false }: { href: string; children: React.ReactNode; muted?: boolean }) {
  return (
    <li>
      <Link
        href={href}
        className={`flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm active:bg-slate-50 ${
          muted ? "opacity-60" : ""
        }`}
      >
        <div className="min-w-0 flex-1">{children}</div>
        <span aria-hidden className="text-2xl text-slate-400">
          ›
        </span>
      </Link>
    </li>
  );
}

export function SmallLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-[15px] font-semibold text-white active:bg-brand-dark"
    >
      {children}
    </Link>
  );
}

export function Badge({ tone = "slate", children }: { tone?: "slate" | "red" | "amber" | "green" | "blue"; children: React.ReactNode }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    red: "bg-red-100 text-red-800",
    amber: "bg-amber-100 text-amber-900",
    green: "bg-emerald-100 text-emerald-800",
    blue: "bg-brand-light text-brand-dark",
  };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-medium ${tones[tone]}`}>{children}</span>;
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border-2 border-dashed border-slate-300 p-6 text-center text-slate-600">{children}</p>;
}

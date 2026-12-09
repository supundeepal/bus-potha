import type { TFunction } from "@/i18n/translate";
import { formatLKR } from "@/lib/format";
import { CATEGORY_ICONS } from "@/components/icons";

// Plain SVG charts (no chart library: fast on cheap phones).
// Series colours income/expense are validated for colour-blind separation;
// identity is never colour-alone (legend + table + tooltips).

const INCOME = "var(--color-income)";
const EXPENSE = "var(--color-expense)";

function compact(n: number) {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${+(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

export type DayPoint = { day: string; income: number; expenses: number };

/** Grouped bars: income vs expenses for each day. */
export function IncomeExpenseChart({ points, t, highlight }: { points: DayPoint[]; t: TFunction; highlight?: string }) {
  const W = 340, H = 190, L = 34, R = 6, T = 10, B = 24;
  const pw = W - L - R, ph = H - T - B;
  const max = niceMax(Math.max(...points.map((p) => Math.max(p.income, p.expenses)), 0));
  const y = (v: number) => T + ph - (v / max) * ph;
  const gw = pw / Math.max(points.length, 1);
  const bw = Math.max(2, Math.min(14, (gw - 4) / 2 - 1));
  const every = points.length > 10 ? 5 : 1;
  const ticks = [0, max / 2, max];
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold">{t("dash.chartTitle")}</span>
        <span className="flex gap-3 text-sm text-slate-700">
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm" style={{ background: INCOME }} />
            {t("dash.income")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm" style={{ background: EXPENSE }} />
            {t("dash.expenses")}
          </span>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="max-h-72 w-full" role="img" aria-label={t("dash.chartTitle")}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth="1" />
            <text x={L - 5} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#64748b">
              {compact(v)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const gx = L + i * gw + gw / 2;
          const hi = highlight === p.day;
          const dayNo = Number(p.day.slice(8));
          return (
            <g key={p.day}>
              <title>{`${p.day}\n${t("dash.income")}: ${formatLKR(p.income)}\n${t("dash.expenses")}: ${formatLKR(p.expenses)}`}</title>
              {hi && <rect x={L + i * gw} y={T} width={gw} height={ph} fill="#eff6ff" />}
              {/* hit target bigger than the marks */}
              <rect x={L + i * gw} y={T} width={gw} height={ph + B} fill="transparent" />
              {p.income > 0 && (
                <rect x={gx - bw - 1} y={y(p.income)} width={bw} height={T + ph - y(p.income)} rx={Math.min(3, bw / 2)} fill={INCOME} />
              )}
              {p.expenses > 0 && (
                <rect x={gx + 1} y={y(p.expenses)} width={bw} height={T + ph - y(p.expenses)} rx={Math.min(3, bw / 2)} fill={EXPENSE} />
              )}
              {(i % every === 0 || i === points.length - 1) && (
                <text x={gx} y={H - 6} textAnchor="middle" fontSize="10" fill={hi ? "#1e3a8a" : "#64748b"} fontWeight={hi ? 700 : 400}>
                  {dayNo}
                </text>
              )}
            </g>
          );
        })}
        <line x1={L} x2={W - R} y1={T + ph} y2={T + ph} stroke="#cbd5e1" strokeWidth="1" />
      </svg>
      <table className="sr-only">
        <thead>
          <tr>
            <th>Date</th>
            <th>{t("dash.income")}</th>
            <th>{t("dash.expenses")}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.day}>
              <td>{p.day}</td>
              <td>{p.income}</td>
              <td>{p.expenses}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Ranked bars: where the money went, by category (one hue, labelled). */
export function ExpenseBreakdown({ rows, t }: { rows: { category: keyof typeof CATEGORY_ICONS; amount: number }[]; t: TFunction }) {
  const total = rows.reduce((s, r) => s + r.amount, 0);
  if (!total) return null;
  const sorted = [...rows].sort((a, b) => b.amount - a.amount);
  const max = sorted[0].amount;
  return (
    <figure>
      <figcaption className="mb-3 font-bold">{t("dash.breakdownTitle")}</figcaption>
      <ul className="space-y-3">
        {sorted.map((r) => {
          const Icon = CATEGORY_ICONS[r.category];
          const pct = Math.round((r.amount / total) * 100);
          return (
            <li key={r.category} className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-light text-accent-dark">
                <Icon size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold">{t(`expenseCategory.${r.category}`)}</span>
                  <span className="whitespace-nowrap text-slate-700">
                    <b>{formatLKR(r.amount)}</b> · {pct}%
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full" style={{ width: `${(r.amount / max) * 100}%`, background: EXPENSE }} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

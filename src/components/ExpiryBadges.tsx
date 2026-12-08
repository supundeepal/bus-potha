import { Badge } from "@/components/ui/Card";
import { daysUntil } from "@/lib/dates";
import type { TFunction } from "@/i18n/translate";
import type { MessageKey } from "@/i18n/translate";

/** Shows a badge for each date that is past or within `warnDays`. */
export function ExpiryBadges({
  items,
  t,
  warnDays = 30,
}: {
  items: { label: MessageKey; date: string | null }[];
  t: TFunction;
  warnDays?: number;
}) {
  const due = items
    .filter((i): i is { label: MessageKey; date: string } => Boolean(i.date))
    .map((i) => ({ ...i, days: daysUntil(i.date) }))
    .filter((i) => i.days <= warnDays)
    .sort((a, b) => a.days - b.days);
  if (due.length === 0) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {due.map((i) => (
        <Badge key={i.label} tone={i.days < 0 ? "red" : "amber"}>
          {t(i.label)}: {i.days < 0 ? t("bus.expired") : t("bus.expiresIn", { n: i.days })}
        </Badge>
      ))}
    </span>
  );
}

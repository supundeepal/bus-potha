import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { Badge, EmptyState, ListLink, PageTitle, SmallLink } from "@/components/ui/Card";
import { ExpiryBadges } from "@/components/ExpiryBadges";
import { formatLkMobile } from "@/lib/phone";
import type { Staff } from "@/lib/types";
import type { TFunction } from "@/i18n/translate";

function StaffRow({ s, t }: { s: Staff; t: TFunction }) {
  return (
    <ListLink href={`/owner/staff/${s.id}`} muted={!s.active}>
      <p className="font-semibold">{s.full_name}</p>
      <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <Badge tone={s.role === "conductor" ? "green" : "slate"}>{t(`roles.${s.role}`)}</Badge>
        {s.phone && <span>{formatLkMobile(s.phone)}</span>}
        {s.active && !s.user_id && <Badge tone="amber">{t("staff.noLogin")}</Badge>}
      </p>
      {s.active && s.role === "driver" && (
        <ExpiryBadges t={t} items={[{ label: "staff.licenceExpiry", date: s.driving_licence_expiry }]} />
      )}
    </ListLink>
  );
}

export default async function StaffPage() {
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase.from("staff").select("*").eq("org_id", owner.orgId).order("role").order("full_name");
  const all = (data ?? []) as Staff[];
  const active = all.filter((s) => s.active);
  const inactive = all.filter((s) => !s.active);

  return (
    <>
      <PageTitle title={t("staff.title")} action={<SmallLink href="/owner/staff/new">{t("common.add")}</SmallLink>} />
      {all.length === 0 && <EmptyState>{t("staff.empty")}</EmptyState>}
      <ul className="space-y-2">
        {active.map((s) => (
          <StaffRow key={s.id} s={s} t={t} />
        ))}
      </ul>
      {inactive.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer py-2 font-medium text-slate-600">
            {t("staff.inactiveList")} ({inactive.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {inactive.map((s) => (
              <StaffRow key={s.id} s={s} t={t} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

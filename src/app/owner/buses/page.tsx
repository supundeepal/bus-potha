import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { Badge, EmptyState, ListLink, PageTitle, SmallLink } from "@/components/ui/Card";
import { ExpiryBadges } from "@/components/ExpiryBadges";
import { BUS_EXPIRY_FIELDS, type Bus } from "@/lib/types";

export default async function BusesPage() {
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const [{ data }, { data: routeRows }] = await Promise.all([
    supabase.from("buses").select("*").eq("org_id", owner.orgId).order("active", { ascending: false }).order("reg_no"),
    supabase.from("routes").select("id, name, route_no").eq("org_id", owner.orgId),
  ]);
  const routeById = new Map((routeRows ?? []).map((r) => [r.id as string, r as { name: string; route_no: string | null }]));
  const buses = ((data ?? []) as Bus[]).map((b) => ({
    ...b,
    routes: b.default_route_id ? (routeById.get(b.default_route_id) ?? null) : null,
  }));

  return (
    <>
      <PageTitle title={t("bus.title")} action={<SmallLink href="/owner/buses/new">{t("common.add")}</SmallLink>} />
      {buses.length === 0 ? (
        <EmptyState>{t("bus.empty")}</EmptyState>
      ) : (
        <ul className="space-y-2">
          {buses.map((b) => (
            <ListLink key={b.id} href={`/owner/buses/${b.id}`} muted={!b.active}>
              <p className="text-lg font-bold tracking-wide">
                {b.reg_no} {b.nickname && <span className="font-normal text-slate-600">· {b.nickname}</span>}
              </p>
              {b.routes && (
                <p className="text-sm text-slate-600">
                  {b.routes.route_no && <span className="mr-1 text-brand">{b.routes.route_no}</span>}
                  {b.routes.name}
                </p>
              )}
              {!b.active && <Badge>{t("common.inactive")}</Badge>}
              <ExpiryBadges t={t} items={BUS_EXPIRY_FIELDS.map(([k, label]) => ({ label, date: b[k] }))} />
            </ListLink>
          ))}
        </ul>
      )}
    </>
  );
}

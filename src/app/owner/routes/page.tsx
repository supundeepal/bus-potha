import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/i18n/server";
import { Badge, EmptyState, ListLink, PageTitle, SmallLink } from "@/components/ui/Card";
import type { Route } from "@/lib/types";

export default async function RoutesPage() {
  const owner = await requireOwner();
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase
    .from("routes")
    .select("*")
    .eq("org_id", owner.orgId)
    .order("active", { ascending: false })
    .order("name");
  const routes = (data ?? []) as Route[];

  return (
    <>
      <PageTitle title={t("route.title")} action={<SmallLink href="/owner/routes/new">{t("common.add")}</SmallLink>} />
      {routes.length === 0 ? (
        <EmptyState>{t("route.empty")}</EmptyState>
      ) : (
        <ul className="space-y-2">
          {routes.map((r) => (
            <ListLink key={r.id} href={`/owner/routes/${r.id}`} muted={!r.active}>
              <p className="font-semibold">
                {r.route_no && <span className="mr-2 text-brand">{r.route_no}</span>}
                {r.name}
              </p>
              <p className="text-sm text-slate-600">
                {Number(r.distance_km)} {t("common.km")} {!r.active && <Badge>{t("common.inactive")}</Badge>}
              </p>
            </ListLink>
          ))}
        </ul>
      )}
    </>
  );
}

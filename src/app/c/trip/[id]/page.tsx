import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { canConduct, getCrewShared, getMyDuty, previousSerials, type TicketEntry, type Trip } from "@/lib/crew";
import { formatTimeLK } from "@/lib/format";
import { Badge } from "@/components/ui/Card";
import type { FareValue, Route } from "@/lib/types";
import { TripForm, type TicketRow } from "./TripForm";
import { TripPhotos } from "./TripPhotos";

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase.from("trips").select("*").eq("id", id).maybeSingle();
  const trip = data as Trip | null;
  if (!trip) notFound();
  const { me, duty } = await getMyDuty(trip.duty_day_id);
  if (!duty) notFound();
  if (!canConduct(me, duty, await getCrewShared(duty.org_id)) || trip.status === "cancelled") redirect("/c");

  const [{ data: fares }, { data: entries }, { data: route }, { data: photos }, prev] = await Promise.all([
    supabase.from("fare_values").select("*").eq("org_id", duty.org_id).eq("active", true).order("amount"),
    supabase.from("trip_ticket_entries").select("*").eq("trip_id", id).order("created_at"),
    trip.route_id
      ? supabase.from("routes").select("*").eq("id", trip.route_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("trip_photos").select("id, storage_path").eq("trip_id", id).order("created_at"),
    previousSerials(trip.bus_id, trip.start_time),
  ]);

  // One row per ticket book: saved rows first, otherwise the last number from the previous trip.
  const saved = (entries ?? []) as TicketEntry[];
  const fareAmounts = [
    ...new Set([...((fares ?? []) as FareValue[]).map((f) => Number(f.amount)), ...saved.map((e) => Number(e.fare_value))]),
  ].sort((a, b) => a - b);
  const rows: TicketRow[] = fareAmounts.flatMap((fare) => {
    const mine = saved.filter((e) => Number(e.fare_value) === fare);
    if (mine.length)
      return mine.map((e) => ({ key: e.id, fare, start: String(e.start_serial), end: e.end_serial === e.start_serial ? "" : String(e.end_serial) }));
    return [{ key: `new-${fare}`, fare, start: prev[String(fare)] !== undefined ? String(prev[String(fare)]) : "", end: "" }];
  });

  const photoRows = (photos ?? []) as { id: string; storage_path: string }[];
  const { data: signed } = photoRows.length
    ? await supabase.storage.from("trip-photos").createSignedUrls(photoRows.map((p) => p.storage_path), 3600)
    : { data: [] };
  const photoList = photoRows.map((p) => ({
    id: p.id,
    path: p.storage_path,
    url: signed?.find((s) => s.path === p.storage_path)?.signedUrl ?? null,
  }));

  const r = route as Route | null;
  const dirLabel = r
    ? trip.direction === "up"
      ? `${r.start_point} → ${r.end_point}`
      : `${r.end_point} → ${r.start_point}`
    : t(`conductor.${trip.direction}`);

  return (
    <div className="space-y-4">
      <Link href="/c" className="inline-flex min-h-11 items-center font-semibold text-brand">
        {t("trip.back")}
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{t("trip.title", { n: trip.trip_no })}</h1>
          <p className="text-lg text-slate-700">{dirLabel}</p>
          <p className="text-sm text-slate-500">
            {formatTimeLK(trip.start_time)}
            {trip.end_time && ` – ${formatTimeLK(trip.end_time)}`}
          </p>
        </div>
        <Badge tone={trip.status === "in_progress" ? "amber" : "green"}>
          {t(trip.status === "in_progress" ? "trip.inProgress" : "trip.completed")}
        </Badge>
      </div>

      <TripForm
        tripId={trip.id}
        running={trip.status === "in_progress"}
        initialRows={rows}
        initialCash={Number(trip.cash_no_ticket) ? String(Number(trip.cash_no_ticket)) : ""}
        initialNotes={trip.notes ?? ""}
        photos={<TripPhotos tripId={trip.id} orgId={duty.org_id} photos={photoList} />}
      />
    </div>
  );
}

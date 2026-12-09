/**
 * Daily job: delete ticket-book photos and receipt photos older than
 * PHOTO_MAX_AGE_DAYS. The numbers (income, expenses, ticket serials) are kept
 * forever; only the pictures go, so the free 1 GB storage never fills up.
 *
 * Runs with the secret key (no user), from the Cloudflare cron in
 * custom-worker.ts. Imports nothing from Next.js so it can run outside it.
 *
 * Storage paths are `<org_id>/<yyyy-mm>/<uuid>.jpg` (see src/lib/upload.ts).
 * The job walks the buckets rather than the tables, so files whose database
 * row was never saved (upload then app closed) are cleaned up too.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export const PHOTO_MAX_AGE_DAYS = 120;

const BUCKETS = ["trip-photos", "receipts"] as const;
type Bucket = (typeof BUCKETS)[number];

const PAGE = 1000;
const CHUNK = 100;
const DAY_MS = 86_400_000;

type Entry = { name: string; id: string | null; created_at: string | null };

async function listAll(db: SupabaseClient, bucket: Bucket, prefix: string): Promise<Entry[]> {
  const out: Entry[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await db.storage
      .from(bucket)
      .list(prefix, { limit: PAGE, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`list ${bucket}/${prefix}: ${error.message}`);
    out.push(...(data as Entry[]));
    if (data.length < PAGE) return out;
  }
}

/** Folders come back from list() without an id. */
const folders = (entries: Entry[]) => entries.filter((e) => e.id === null).map((e) => e.name);

/** Remove the database links first, so the app never points at a missing file. */
async function forget(db: SupabaseClient, bucket: Bucket, paths: string[]) {
  const { error } =
    bucket === "trip-photos"
      ? await db.from("trip_photos").delete().in("storage_path", paths)
      : await db.from("expenses").update({ receipt_path: null }).in("receipt_path", paths);
  if (error) throw new Error(`forget ${bucket}: ${error.message}`);
}

export type CleanupResult = Record<Bucket, number>;

export async function cleanupOldPhotos(
  db: SupabaseClient,
  opts: { maxAgeDays?: number; now?: Date; orgIds?: string[] } = {},
): Promise<CleanupResult> {
  const cutoff = (opts.now ?? new Date()).getTime() - (opts.maxAgeDays ?? PHOTO_MAX_AGE_DAYS) * DAY_MS;
  // Month folders after this one only hold newer files (one day of slack for
  // the Sri Lanka / UTC difference), so they are not even listed.
  const lastMonth = new Date(cutoff + DAY_MS).toISOString().slice(0, 7);
  const removed: CleanupResult = { "trip-photos": 0, receipts: 0 };

  for (const bucket of BUCKETS) {
    const orgs = opts.orgIds ?? folders(await listAll(db, bucket, ""));
    for (const org of orgs) {
      const months = folders(await listAll(db, bucket, org)).filter((m) => /^\d{4}-\d{2}$/.test(m) && m <= lastMonth);
      for (const month of months) {
        const old = (await listAll(db, bucket, `${org}/${month}`))
          .filter((f) => f.id !== null && f.created_at && Date.parse(f.created_at) < cutoff)
          .map((f) => `${org}/${month}/${f.name}`);
        for (let i = 0; i < old.length; i += CHUNK) {
          const paths = old.slice(i, i + CHUNK);
          await forget(db, bucket, paths);
          const { error } = await db.storage.from(bucket).remove(paths);
          if (error) throw new Error(`remove ${bucket}: ${error.message}`);
          removed[bucket] += paths.length;
        }
      }
    }
  }
  return removed;
}

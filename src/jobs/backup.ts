/**
 * Weekly job: copy every table (and the login list) into one gzipped JSON
 * file in the Cloudflare R2 bucket, keeping the newest BACKUPS_TO_KEEP.
 * Supabase's free plan has no backups of its own.
 *
 * Photos are not included (they are deleted after 120 days anyway).
 * Passwords and PINs cannot be exported: after a restore, staff PINs must be
 * set again by the owner.
 *
 * To restore: scripts/restore-backup.mjs turns a backup file into SQL.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export const BACKUPS_TO_KEEP = 8;
export const BACKUP_PREFIX = "backups/";

/** Parents before children, so a restore can insert in this order. */
export const BACKUP_TABLES = [
  "organizations",
  "profiles",
  "org_members",
  "routes",
  "buses",
  "fare_values",
  "staff",
  "duty_days",
  "trips",
  "trip_ticket_entries",
  "trip_photos",
  "expenses",
  "staff_payments",
] as const;

const PAGE = 1000;

export type Backup = {
  version: 1;
  created_at: string;
  tables: Record<string, Record<string, unknown>[]>;
  users: { id: string; email?: string; phone?: string; created_at: string; user_metadata: unknown }[];
};

async function allRows(db: SupabaseClient, table: string) {
  // org_members has no id column; its key is (org_id, user_id)
  const order = table === "org_members" ? ["org_id", "user_id"] : ["id"];
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = db.from(table).select("*");
    for (const col of order) q = q.order(col);
    const { data, error } = await q.range(from, from + PAGE - 1);
    if (error) throw new Error(`backup ${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

export async function exportAll(db: SupabaseClient, now = new Date()): Promise<Backup> {
  const tables: Backup["tables"] = {};
  for (const t of BACKUP_TABLES) tables[t] = await allRows(db, t);

  const users: Backup["users"] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: PAGE });
    if (error) throw new Error(`backup users: ${error.message}`);
    for (const u of data.users)
      users.push({ id: u.id, email: u.email, phone: u.phone, created_at: u.created_at, user_metadata: u.user_metadata });
    if (data.users.length < PAGE) break;
  }
  return { version: 1, created_at: now.toISOString(), tables, users };
}

/** The parts of a Cloudflare R2 bucket this job uses. */
export interface BackupStore {
  put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string; contentEncoding?: string } }): Promise<unknown>;
  list(options: { prefix: string; cursor?: string }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>;
  delete(keys: string[]): Promise<void>;
}

async function gzip(text: string): Promise<ArrayBuffer> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

export async function runBackup(db: SupabaseClient, store: BackupStore, now = new Date()) {
  const backup = await exportAll(db, now);
  // Sri Lanka date in the name, e.g. backups/2026-12-13.json.gz
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(now);
  const key = `${BACKUP_PREFIX}${day}.json.gz`;
  const body = await gzip(JSON.stringify(backup));
  await store.put(key, body, { httpMetadata: { contentType: "application/gzip" } });

  // Keep the newest few. Names sort by date.
  const keys: string[] = [];
  let listed = await store.list({ prefix: BACKUP_PREFIX });
  keys.push(...listed.objects.map((o) => o.key));
  while (listed.truncated) {
    listed = await store.list({ prefix: BACKUP_PREFIX, cursor: listed.cursor });
    keys.push(...listed.objects.map((o) => o.key));
  }
  const old = keys.sort().slice(0, Math.max(0, keys.length - BACKUPS_TO_KEEP));
  if (old.length) await store.delete(old);

  const rows = Object.values(backup.tables).reduce((n, r) => n + r.length, 0);
  return { key, bytes: body.byteLength, rows, users: backup.users.length, deleted: old };
}

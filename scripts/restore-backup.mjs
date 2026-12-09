// Turn a weekly backup (backups/<date>.json.gz from Cloudflare R2) into SQL.
//
//   node scripts/restore-backup.mjs 2026-12-13.json.gz > restore.sql
//
// Paste restore.sql into the Supabase SQL editor and run it. Rows that still
// exist are left alone (on conflict do nothing), so it only fills in what is
// missing. Triggers and foreign-key checks are switched off for the load, as
// in a pg_dump restore.
//
// Logins (auth.users) are NOT restored by this script: if they were lost, the
// owner signs up again and resets staff PINs; the backup's "users" list shows
// who had which email/phone.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const TABLES = [
  "organizations", "profiles", "org_members", "routes", "buses", "fare_values", "staff",
  "duty_days", "trips", "trip_ticket_entries", "trip_photos", "expenses", "staff_payments",
];

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/restore-backup.mjs <backup.json.gz>");
  process.exit(1);
}
const raw = readFileSync(file);
const backup = JSON.parse((file.endsWith(".gz") ? gunzipSync(raw) : raw).toString("utf8"));
if (backup.version !== 1) throw new Error("unknown backup version " + backup.version);

const out = [
  `-- Bus Potha restore from backup taken ${backup.created_at}`,
  "begin;",
  "set local session_replication_role = replica;",
];
for (const t of TABLES) {
  const rows = backup.tables[t] ?? [];
  if (!rows.length) continue;
  const json = JSON.stringify(rows);
  let tag = "bp";
  while (json.includes(`$${tag}$`)) tag += "x";
  out.push(
    `-- ${t}: ${rows.length} rows`,
    `insert into public.${t} select * from json_populate_recordset(null::public.${t}, $${tag}$${json}$${tag}$) on conflict do nothing;`,
  );
}
out.push("commit;");
process.stdout.write(out.join("\n") + "\n");

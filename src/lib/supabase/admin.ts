import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

/**
 * Admin client with the SECRET key — bypasses RLS.
 * Use ONLY on the server, and ALWAYS after checking (with the normal RLS client)
 * that the caller may see the thing being read or changed. Used for:
 *  - creating/updating staff login accounts (caller is the owner)
 *  - reading the previous ticket numbers / odometer of a bus (caller is on its duty)
 *  - writing the wages a conductor took from the collection (src/lib/crew-pay.ts)
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("Missing SUPABASE_SECRET_KEY in .env.local");
  return createClient(SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

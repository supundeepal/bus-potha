import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type OwnerContext = {
  userId: string;
  orgId: string;
  orgName: string;
  role: "owner" | "manager";
};

export type StaffContext = {
  userId: string;
  staffId: string;
  orgId: string;
  orgName: string;
  fullName: string;
  role: "driver" | "conductor";
};

/** Who is logged in and what they are, read once per request (RLS applies). */
export const getSessionContext = cache(async () => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { userId: null, owner: null, staff: [] as StaffContext[] };

  const [{ data: memberships }, { data: staffRows }] = await Promise.all([
    supabase
      .from("org_members")
      .select("org_id, role, organizations(name)")
      .eq("user_id", userId)
      .order("created_at"),
    supabase
      .from("staff")
      .select("id, org_id, full_name, role, organizations(name)")
      .eq("user_id", userId)
      .eq("active", true),
  ]);

  const m = memberships?.[0] as unknown as
    | { org_id: string; role: "owner" | "manager"; organizations: { name: string } | null }
    | undefined;
  const owner: OwnerContext | null = m
    ? { userId, orgId: m.org_id, orgName: m.organizations?.name ?? "", role: m.role }
    : null;

  const staff: StaffContext[] = (
    (staffRows ?? []) as unknown as {
      id: string;
      org_id: string;
      full_name: string;
      role: "driver" | "conductor";
      organizations: { name: string } | null;
    }[]
  ).map((s) => ({
    userId,
    staffId: s.id,
    orgId: s.org_id,
    orgName: s.organizations?.name ?? "",
    fullName: s.full_name,
    role: s.role,
  }));

  return { userId, owner, staff };
});

export async function requireOwner(): Promise<OwnerContext> {
  const ctx = await getSessionContext();
  if (!ctx.userId) redirect("/login");
  if (!ctx.owner) redirect("/start");
  return ctx.owner;
}

export async function requireStaff(): Promise<StaffContext[]> {
  const ctx = await getSessionContext();
  if (!ctx.userId) redirect("/login");
  if (ctx.staff.length === 0) redirect("/start");
  return ctx.staff;
}

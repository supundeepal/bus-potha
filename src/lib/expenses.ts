import "server-only";
import { createClient } from "@/lib/supabase/server";
import { FormError, optNumber, optText, requiredNumber, text } from "@/lib/form";

export const EXPENSE_CATEGORIES = ["fuel", "repair", "tyres", "service", "police", "parking", "food", "toll", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type Expense = {
  id: string;
  org_id: string;
  bus_id: string;
  duty_day_id: string | null;
  expense_date: string;
  category: ExpenseCategory;
  amount: number;
  odometer: number | null;
  litres: number | null;
  note: string | null;
  receipt_path: string | null;
  entered_by: string | null;
  created_at: string;
};

/**
 * Read the shared fields of the expense form.
 * `receipt` is: undefined = keep the current photo, null = remove it, string = new photo path.
 */
export function parseExpense(fd: FormData, orgId: string) {
  const category = text(fd, "category") as ExpenseCategory;
  if (!EXPENSE_CATEGORIES.includes(category)) throw new FormError("errors.required");
  const amount = requiredNumber(fd, "amount", { min: 1 });
  const odometer = optNumber(fd, "odometer", { integer: true });
  const litres = optNumber(fd, "litres", { min: 0.01 });
  if (category === "fuel" && (odometer === null || litres === null)) throw new FormError("expense.fuelNeeds");

  const newPath = text(fd, "receipt_path");
  // A photo path must be inside this business's own folder
  if (newPath && !newPath.startsWith(orgId + "/")) throw new FormError("errors.generic");
  const receipt = newPath ? newPath : fd.get("remove_receipt") === "1" ? null : undefined;

  return {
    row: {
      category,
      amount,
      odometer,
      litres: category === "fuel" ? litres : null,
      note: optText(fd, "note"),
    },
    receipt,
  };
}

/** Signed (temporary) links for receipt photos the user is allowed to see. */
export async function receiptUrls(paths: (string | null)[]): Promise<Record<string, string>> {
  const list = paths.filter(Boolean) as string[];
  if (!list.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from("receipts").createSignedUrls(list, 3600);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl as string]));
}

/** Delete a receipt photo that is no longer used (RLS: owner or the uploader). */
export async function deleteReceipt(path: string | null | undefined) {
  if (!path) return;
  const supabase = await createClient();
  await supabase.storage.from("receipts").remove([path]);
}

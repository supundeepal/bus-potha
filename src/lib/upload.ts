"use client";

import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import { todayLK } from "@/lib/format";

export type PhotoBucket = "trip-photos" | "receipts";

/** Compress a camera photo and upload it to `<orgId>/<yyyy-mm>/<uuid>.jpg`. Returns the storage path. */
export async function uploadPhoto(bucket: PhotoBucket, orgId: string, file: File): Promise<string> {
  const blob = await compressImage(file);
  const path = `${orgId}/${todayLK().slice(0, 7)}/${crypto.randomUUID()}.jpg`;
  const { error } = await createClient().storage.from(bucket).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}

export async function removePhoto(bucket: PhotoBucket, path: string) {
  await createClient().storage.from(bucket).remove([path]);
}

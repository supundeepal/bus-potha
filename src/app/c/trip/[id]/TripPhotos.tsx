"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { createClient } from "@/lib/supabase/client";
import { removePhoto, uploadPhoto } from "@/lib/upload";
import { Card } from "@/components/ui/Card";
import { FormError } from "@/components/ui/Field";
import { CameraIcon } from "@/components/icons";

type Photo = { id: string; path: string; url: string | null };

/** Take / send / delete photos of the ticket book pages for one trip. */
export function TripPhotos({ tripId, orgId, photos }: { tripId: string; orgId: string; photos: Photo[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();

  async function upload(file: File) {
    setBusy(true);
    setFailed(false);
    try {
      const path = await uploadPhoto("trip-photos", orgId, file);
      const { error: rowErr } = await createClient().from("trip_photos").insert({ trip_id: tripId, storage_path: path });
      if (rowErr) {
        await removePhoto("trip-photos", path);
        throw rowErr;
      }
      startTransition(() => router.refresh());
    } catch (e) {
      console.error("photo upload failed", e);
      setFailed(true);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(photo: Photo) {
    if (!confirm(t("trip.deletePhotoConfirm"))) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from("trip_photos").delete().eq("id", photo.id);
    if (!error) await supabase.storage.from("trip-photos").remove([photo.path]);
    setBusy(false);
    startTransition(() => router.refresh());
  }

  return (
    <Card>
      <h2 className="text-lg font-bold">{t("trip.photos")}</h2>
      <p className="mb-3 text-sm text-slate-500">{t("trip.photosHint")}</p>
      {photos.length > 0 && (
        <ul className="mb-3 grid grid-cols-3 gap-2">
          {photos.map((p) => (
            <li key={p.id} className="relative">
              {p.url ? (
                <a href={p.url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- signed private URL */}
                  <img src={p.url} alt="" className="aspect-square w-full rounded-xl object-cover" />
                </a>
              ) : (
                <div className="aspect-square w-full rounded-xl bg-slate-100" />
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => remove(p)}
                className="absolute right-1 top-1 rounded-full bg-black/60 px-2 py-0.5 text-xs font-medium text-white"
              >
                {t("trip.deletePhoto")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        data-testid="photo-input"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-navy text-lg font-semibold text-white active:bg-brand-dark disabled:opacity-50"
      >
        <CameraIcon size={22} />
        {busy ? t("trip.uploading") : t("trip.takePhoto")}
      </button>
      {failed && (
        <div className="mt-3">
          <FormError message={t("trip.photoFailed")} />
        </div>
      )}
    </Card>
  );
}

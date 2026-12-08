-- =====================================================================
-- 0300  STORAGE — private buckets for ticket-book photos and receipts
-- Object path MUST start with the organization id:
--     <org_id>/<yyyy-mm>/<uuid>.jpg
-- Photos are compressed in the browser to ~150 KB before upload
-- (free tier = 1 GB ≈ 6,000+ photos).
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('trip-photos', 'trip-photos', false, 2097152, array['image/jpeg', 'image/webp', 'image/png']),
  ('receipts',    'receipts',    false, 2097152, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;

-- Upload: any member (owner or active staff) of the org in the first folder
create policy "bus photos: members upload"
on storage.objects for insert to authenticated
with check (
  bucket_id in ('trip-photos', 'receipts')
  and public.is_org_member(public.try_uuid((storage.foldername(name))[1]))
);

-- View: owners see all their org's photos; staff see what they uploaded
create policy "bus photos: owner or uploader reads"
on storage.objects for select to authenticated
using (
  bucket_id in ('trip-photos', 'receipts')
  and ( public.is_org_owner(public.try_uuid((storage.foldername(name))[1]))
        or owner_id = (select auth.uid())::text )
);

-- Delete: owner, or the uploader (e.g. retake a blurry photo)
create policy "bus photos: owner or uploader deletes"
on storage.objects for delete to authenticated
using (
  bucket_id in ('trip-photos', 'receipts')
  and ( public.is_org_owner(public.try_uuid((storage.foldername(name))[1]))
        or owner_id = (select auth.uid())::text )
);

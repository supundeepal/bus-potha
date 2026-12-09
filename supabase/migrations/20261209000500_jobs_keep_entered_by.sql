-- =====================================================================
-- 0500  Background jobs (photo cleanup) update expenses with the secret
--       key, where auth.uid() is null. Only overwrite entered_by when a
--       real logged-in non-owner writes the row.
-- =====================================================================
create or replace function public.expenses_before_write()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  select org_id into new.org_id from public.buses where id = new.bus_id;
  if new.org_id is null then raise exception 'bus not found'; end if;
  select id into new.duty_day_id from public.duty_days
   where bus_id = new.bus_id and duty_date = new.expense_date;
  if (select auth.uid()) is not null and not public.is_org_owner(new.org_id) then
    new.entered_by := (select auth.uid());
  end if;
  return new;
end $$;

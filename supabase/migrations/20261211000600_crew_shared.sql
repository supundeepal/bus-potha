-- =====================================================================
-- 0600  "Both can enter everything": when organizations.settings.crew.shared
--       is true (the default), the driver on a duty day may do everything
--       the conductor may: trips, ticket numbers, photos, any expense,
--       closing the day. Both see and edit all of that day's expenses and
--       photos. Switched off, the old rules apply (driver: fuel only).
-- =====================================================================

-- Is "both can enter everything" on for this business? (default: yes)
create or replace function public.crew_shared(p_org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select (settings->'crew'->>'shared')::boolean
                   from public.organizations where id = p_org), true);
$$;

-- Can the current user WRITE trip data for this duty day?
-- Conductor always; driver too when crew_shared. Today (or yesterday before 04:00), not closed.
create or replace function public.can_conduct(p_duty uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.duty_days dd
    join public.staff s on s.id in (dd.conductor_id, dd.driver_id)
    where dd.id = p_duty
      and s.user_id = (select auth.uid()) and s.active
      and (s.id = dd.conductor_id or public.crew_shared(dd.org_id))
      and dd.status <> 'closed'
      and public.duty_date_is_open(dd.duty_date));
$$;

-- May the current user add an expense of this category for this bus on this date?
-- The driver slot is limited to fuel unless crew_shared.
create or replace function public.can_add_expense(p_bus uuid, p_category public.expense_category, p_date date)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.duty_date_is_open(p_date) and exists (
    select 1 from public.duty_days dd
    join public.staff s on s.id in (dd.driver_id, dd.conductor_id)
    where dd.bus_id = p_bus and dd.duty_date = p_date and dd.status <> 'closed'
      and s.user_id = (select auth.uid()) and s.active
      and (s.id = dd.conductor_id or p_category = 'fuel' or public.crew_shared(dd.org_id)));
$$;

-- Expenses: the crew-mate's rows are visible and editable when crew_shared
drop policy exp_select on public.expenses;
drop policy exp_update on public.expenses;
drop policy exp_delete on public.expenses;
create policy exp_select on public.expenses for select to authenticated
  using (public.is_org_owner(org_id) or entered_by = (select auth.uid())
         or (public.crew_shared(org_id) and public.is_on_duty(duty_day_id)));
create policy exp_update on public.expenses for update to authenticated
  using (public.is_org_owner(org_id)
         or ((entered_by = (select auth.uid()) or (public.crew_shared(org_id) and public.is_on_duty(duty_day_id)))
             and public.can_add_expense(bus_id, category, expense_date)))
  with check (public.is_org_owner(org_id) or public.can_add_expense(bus_id, category, expense_date));
create policy exp_delete on public.expenses for delete to authenticated
  using (public.is_org_owner(org_id)
         or ((entered_by = (select auth.uid()) or (public.crew_shared(org_id) and public.is_on_duty(duty_day_id)))
             and public.can_add_expense(bus_id, category, expense_date)));

-- "Entered by" is set once, on insert; a crew-mate's edit does not take it over
create or replace function public.expenses_before_write()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  select org_id into new.org_id from public.buses where id = new.bus_id;
  if new.org_id is null then raise exception 'bus not found'; end if;
  select id into new.duty_day_id from public.duty_days
   where bus_id = new.bus_id and duty_date = new.expense_date;
  if (select auth.uid()) is not null and not public.is_org_owner(new.org_id) then
    if tg_op = 'INSERT' then
      new.entered_by := (select auth.uid());
    else
      new.entered_by := old.entered_by;
    end if;
  end if;
  return new;
end $$;

-- Photos: staff of the business may open its photos (they only learn a
-- photo's path from rows RLS already lets them see)
drop policy "bus photos: owner or uploader reads" on storage.objects;
create policy "bus photos: members read"
on storage.objects for select to authenticated
using (
  bucket_id in ('trip-photos', 'receipts')
  and public.is_org_member(public.try_uuid((storage.foldername(name))[1]))
);

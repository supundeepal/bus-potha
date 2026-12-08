-- =====================================================================
-- 0200  RLS + BUSINESS RULES
-- Who can do what is decided HERE, in the database, not in the UI.
--   owner/manager : everything inside their own organization
--   conductor     : trips, ticket entries, photos, expenses — only for the
--                   duty day they are assigned to, only "today"
--   driver        : fuel expenses for the bus they are assigned to today
-- "Today" = Asia/Colombo date; until 04:00 the previous day is still open
-- (late-night last trips).
-- =====================================================================

-- ---------- Helper functions (security definer → no RLS recursion) ----------
create or replace function public.is_org_owner(p_org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.org_members m
                 where m.org_id = p_org and m.user_id = (select auth.uid()));
$$;

create or replace function public.is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_org_owner(p_org)
      or exists (select 1 from public.staff s
                 where s.org_id = p_org and s.user_id = (select auth.uid()) and s.active);
$$;

create or replace function public.duty_date_is_open(d date)
returns boolean language sql stable
as $$
  select d = public.today_lk()
      or (d = public.today_lk() - 1
          and (now() at time zone 'Asia/Colombo')::time < time '04:00');
$$;

-- Is the current user on this duty day's crew? (any date — for reading)
create or replace function public.is_on_duty(p_duty uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.duty_days dd
    join public.staff s on s.id in (dd.driver_id, dd.conductor_id)
    where dd.id = p_duty and s.user_id = (select auth.uid()) and s.active);
$$;

-- Can the current user WRITE trip data for this duty day? (conductor, today, not closed)
create or replace function public.can_conduct(p_duty uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.duty_days dd
    join public.staff s on s.id = dd.conductor_id
    where dd.id = p_duty
      and s.user_id = (select auth.uid()) and s.active
      and dd.status <> 'closed'
      and public.duty_date_is_open(dd.duty_date));
$$;

create or replace function public.trip_duty(p_trip uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select duty_day_id from public.trips where id = p_trip $$;

create or replace function public.trip_org(p_trip uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select org_id from public.trips where id = p_trip $$;

-- May the current user add an expense of this category for this bus on this date?
create or replace function public.can_add_expense(p_bus uuid, p_category public.expense_category, p_date date)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.duty_date_is_open(p_date) and exists (
    select 1 from public.duty_days dd
    join public.staff s on s.id in (dd.driver_id, dd.conductor_id)
    where dd.bus_id = p_bus and dd.duty_date = p_date and dd.status <> 'closed'
      and s.user_id = (select auth.uid()) and s.active
      and (s.role = 'conductor' or p_category = 'fuel'));
$$;

-- Staff may see the names of crew-mates on their own recent duties
create or replace function public.shares_duty_with(p_staff uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.duty_days dd
    join public.staff me on me.id in (dd.driver_id, dd.conductor_id)
    where me.user_id = (select auth.uid())
      and p_staff in (dd.driver_id, dd.conductor_id)
      and dd.duty_date >= public.today_lk() - 7);
$$;

create or replace function public.try_uuid(p text)
returns uuid language plpgsql immutable
as $$ begin return p::uuid; exception when others then return null; end $$;

-- ---------- RPC: owner creates their organization ----------
create or replace function public.create_organization(p_name text, p_phone text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_org uuid;
begin
  if (select auth.uid()) is null then raise exception 'not authenticated'; end if;
  insert into public.organizations (name, phone, created_by)
  values (p_name, p_phone, (select auth.uid())) returning id into v_org;
  insert into public.org_members (org_id, user_id, role) values (v_org, (select auth.uid()), 'owner');
  insert into public.fare_values (org_id, amount, sort_order)
  select v_org, a, row_number() over () from unnest(array[30,50,70,100,150,200]::numeric[]) a;
  return v_org;
end $$;
revoke all on function public.create_organization(text, text) from public, anon;
grant execute on function public.create_organization(text, text) to authenticated;

-- ---------- Integrity triggers ----------
-- Trips: copy org/bus/route from the duty day, auto trip number, mark duty active
create or replace function public.trips_before_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare dd public.duty_days;
begin
  select * into dd from public.duty_days where id = new.duty_day_id;
  if not found then raise exception 'duty day not found'; end if;
  new.org_id := dd.org_id;
  new.bus_id := dd.bus_id;
  new.route_id := coalesce(new.route_id, dd.route_id);
  if new.trip_no is null then
    select coalesce(max(trip_no), 0) + 1 into new.trip_no from public.trips where duty_day_id = dd.id;
  end if;
  return new;
end $$;
create trigger trg_trips_bi before insert on public.trips
  for each row execute function public.trips_before_insert();

create or replace function public.trips_before_update()
returns trigger language plpgsql
as $$
begin
  if new.duty_day_id <> old.duty_day_id or new.org_id <> old.org_id or new.bus_id <> old.bus_id then
    raise exception 'cannot move a trip to another duty day';
  end if;
  return new;
end $$;
create trigger trg_trips_bu before update on public.trips
  for each row execute function public.trips_before_update();

create or replace function public.trips_after_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.duty_days set status = 'active' where id = new.duty_day_id and status = 'planned';
  return null;
end $$;
create trigger trg_trips_ai after insert on public.trips
  for each row execute function public.trips_after_insert();

-- Child rows of a trip get org_id from the trip
create or replace function public.copy_org_from_trip()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  select org_id into new.org_id from public.trips where id = new.trip_id;
  if new.org_id is null then raise exception 'trip not found'; end if;
  return new;
end $$;
create trigger trg_org before insert or update of trip_id on public.trip_ticket_entries
  for each row execute function public.copy_org_from_trip();
create trigger trg_org before insert or update of trip_id on public.trip_photos
  for each row execute function public.copy_org_from_trip();

-- Expenses: org from bus, link to duty day, non-owners cannot fake entered_by
create or replace function public.expenses_before_write()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  select org_id into new.org_id from public.buses where id = new.bus_id;
  if new.org_id is null then raise exception 'bus not found'; end if;
  select id into new.duty_day_id from public.duty_days
   where bus_id = new.bus_id and duty_date = new.expense_date;
  if not public.is_org_owner(new.org_id) then
    new.entered_by := (select auth.uid());
  end if;
  return new;
end $$;
create trigger trg_exp_bw before insert or update on public.expenses
  for each row execute function public.expenses_before_write();

-- Duty days: crew may only fill odometers / notes / status, never re-assign
create or replace function public.guard_duty_day_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'closed' and new.end_odometer is null then
    raise exception 'end odometer is required to close the day';
  end if;
  if new.status = 'closed' and old.status <> 'closed' then new.closed_at := now(); end if;
  if public.is_org_owner(old.org_id) then return new; end if;

  if new.org_id <> old.org_id or new.bus_id <> old.bus_id or new.duty_date <> old.duty_date
     or new.route_id is distinct from old.route_id
     or new.driver_id is distinct from old.driver_id
     or new.conductor_id is distinct from old.conductor_id then
    raise exception 'only the owner can change the duty assignment';
  end if;
  if old.status = 'closed' then raise exception 'duty day is closed'; end if;
  return new;
end $$;
create trigger trg_duty_guard before update on public.duty_days
  for each row execute function public.guard_duty_day_update();

-- ---------- Enable RLS everywhere ----------
alter table public.organizations       enable row level security;
alter table public.profiles            enable row level security;
alter table public.org_members         enable row level security;
alter table public.routes              enable row level security;
alter table public.buses               enable row level security;
alter table public.fare_values         enable row level security;
alter table public.staff               enable row level security;
alter table public.duty_days           enable row level security;
alter table public.trips               enable row level security;
alter table public.trip_ticket_entries enable row level security;
alter table public.trip_photos         enable row level security;
alter table public.expenses            enable row level security;
alter table public.staff_payments      enable row level security;

-- ---------- Explicit grants ----------
-- The project is created WITHOUT "Grant API access to new tables automatically",
-- so we grant exactly what is needed: logged-in users (subject to RLS below)
-- and the server-side service role. Anonymous visitors get nothing.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
revoke all on all tables in schema public from anon;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;

-- ---------- organizations ----------
create policy org_select on public.organizations for select to authenticated
  using (public.is_org_member(id));
create policy org_update on public.organizations for update to authenticated
  using (public.is_org_owner(id)) with check (public.is_org_owner(id));
-- insert only through create_organization(); no delete from the app

-- ---------- profiles ----------
create policy profile_self_select on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profile_self_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------- org_members ----------
create policy members_select on public.org_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_org_owner(org_id));
create policy members_insert on public.org_members for insert to authenticated
  with check (public.is_org_owner(org_id));
create policy members_delete on public.org_members for delete to authenticated
  using (public.is_org_owner(org_id) and user_id <> (select auth.uid()));

-- ---------- routes / buses / fare_values : staff read, owner writes ----------
create policy routes_select on public.routes for select to authenticated using (public.is_org_member(org_id));
create policy routes_write  on public.routes for all    to authenticated
  using (public.is_org_owner(org_id)) with check (public.is_org_owner(org_id));

create policy buses_select on public.buses for select to authenticated using (public.is_org_member(org_id));
create policy buses_write  on public.buses for all    to authenticated
  using (public.is_org_owner(org_id)) with check (public.is_org_owner(org_id));

create policy fares_select on public.fare_values for select to authenticated using (public.is_org_member(org_id));
create policy fares_write  on public.fare_values for all    to authenticated
  using (public.is_org_owner(org_id)) with check (public.is_org_owner(org_id));

-- ---------- staff ----------
create policy staff_select on public.staff for select to authenticated
  using (public.is_org_owner(org_id) or user_id = (select auth.uid()) or public.shares_duty_with(id));
create policy staff_write on public.staff for all to authenticated
  using (public.is_org_owner(org_id)) with check (public.is_org_owner(org_id));

-- ---------- duty_days ----------
create policy duty_select on public.duty_days for select to authenticated
  using (public.is_org_owner(org_id) or public.is_on_duty(id));
create policy duty_owner_insert on public.duty_days for insert to authenticated
  with check (public.is_org_owner(org_id));
create policy duty_owner_delete on public.duty_days for delete to authenticated
  using (public.is_org_owner(org_id));
create policy duty_update on public.duty_days for update to authenticated
  using (public.is_org_owner(org_id)
         or (public.is_on_duty(id) and status <> 'closed' and public.duty_date_is_open(duty_date)))
  with check (public.is_org_owner(org_id) or public.is_on_duty(id));

-- ---------- trips ----------
create policy trips_select on public.trips for select to authenticated
  using (public.is_org_owner(org_id) or public.is_on_duty(duty_day_id));
create policy trips_insert on public.trips for insert to authenticated
  with check (public.is_org_owner(org_id) or public.can_conduct(duty_day_id));
create policy trips_update on public.trips for update to authenticated
  using (public.is_org_owner(org_id) or public.can_conduct(duty_day_id))
  with check (public.is_org_owner(org_id) or public.can_conduct(duty_day_id));
create policy trips_delete on public.trips for delete to authenticated
  using (public.is_org_owner(org_id));

-- ---------- trip_ticket_entries ----------
create policy tte_select on public.trip_ticket_entries for select to authenticated
  using (public.is_org_owner(org_id) or public.is_on_duty(public.trip_duty(trip_id)));
create policy tte_write on public.trip_ticket_entries for all to authenticated
  using (public.is_org_owner(org_id) or public.can_conduct(public.trip_duty(trip_id)))
  with check (public.is_org_owner(public.trip_org(trip_id)) or public.can_conduct(public.trip_duty(trip_id)));

-- ---------- trip_photos ----------
create policy tp_select on public.trip_photos for select to authenticated
  using (public.is_org_owner(org_id) or public.is_on_duty(public.trip_duty(trip_id)));
create policy tp_write on public.trip_photos for all to authenticated
  using (public.is_org_owner(org_id) or public.can_conduct(public.trip_duty(trip_id)))
  with check (public.is_org_owner(public.trip_org(trip_id)) or public.can_conduct(public.trip_duty(trip_id)));

-- ---------- expenses ----------
create policy exp_select on public.expenses for select to authenticated
  using (public.is_org_owner(org_id) or entered_by = (select auth.uid()));
create policy exp_insert on public.expenses for insert to authenticated
  with check (public.is_org_owner(org_id)
              or (entered_by = (select auth.uid()) and public.can_add_expense(bus_id, category, expense_date)));
create policy exp_update on public.expenses for update to authenticated
  using (public.is_org_owner(org_id)
         or (entered_by = (select auth.uid()) and public.can_add_expense(bus_id, category, expense_date)))
  with check (public.is_org_owner(org_id)
              or (entered_by = (select auth.uid()) and public.can_add_expense(bus_id, category, expense_date)));
create policy exp_delete on public.expenses for delete to authenticated
  using (public.is_org_owner(org_id)
         or (entered_by = (select auth.uid()) and public.can_add_expense(bus_id, category, expense_date)));

-- ---------- staff_payments ----------
create policy pay_select on public.staff_payments for select to authenticated
  using (public.is_org_owner(org_id)
         or staff_id in (select id from public.staff where user_id = (select auth.uid())));
create policy pay_write on public.staff_payments for all to authenticated
  using (public.is_org_owner(org_id)) with check (public.is_org_owner(org_id));

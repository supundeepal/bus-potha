-- =====================================================================
-- ALL MIGRATIONS IN ONE FILE — paste into Supabase SQL Editor and Run ONCE.
-- Generated from supabase/migrations/*.sql (do not edit here; edit those files).
-- =====================================================================

-- >>>>>>>>>> 20261207000100_core_schema.sql
-- =====================================================================
-- 0100  CORE SCHEMA  — Bus management (multi-tenant)
-- Money: numeric(12,2) LKR.  Dates: duty_date is Asia/Colombo local date.
-- All primary keys are UUIDs that the CLIENT may generate (needed later
-- for offline entry + sync: the same row can be re-sent without duplicates).
-- =====================================================================

-- ---------- Enums ----------
create type public.staff_role       as enum ('driver', 'conductor');
create type public.pay_type         as enum ('daily', 'per_trip', 'percent_of_income', 'none');
create type public.duty_status      as enum ('planned', 'active', 'closed');
create type public.trip_direction   as enum ('up', 'down');            -- up = start→end, down = end→start
create type public.trip_status      as enum ('in_progress', 'completed', 'cancelled');
create type public.expense_category as enum ('fuel', 'repair', 'tyres', 'service', 'police',
                                             'parking', 'food', 'toll', 'other');
create type public.payment_kind     as enum ('wage', 'advance', 'deduction', 'bonus');

-- ---------- Helpers ----------
create or replace function public.today_lk()
returns date language sql stable
as $$ select (now() at time zone 'Asia/Colombo')::date $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql
as $$ begin new.updated_at := now(); return new; end $$;

-- ---------- Organizations (one per bus owner / company) ----------
create table public.organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 2 and 120),
  phone       text,
  settings    jsonb not null default '{}'::jsonb,     -- e.g. alert thresholds later
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- Profiles (1:1 with auth.users) ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  phone       text,
  locale      text not null default 'si' check (locale in ('si', 'en')),
  created_at  timestamptz not null default now()
);

-- Owners / managers of an organization.  (Drivers & conductors are in staff.)
create table public.org_members (
  org_id      uuid not null references public.organizations(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null default 'owner' check (role in ('owner', 'manager')),
  created_at  timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index on public.org_members (user_id);

-- ---------- Routes ----------
create table public.routes (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations(id) on delete cascade,
  route_no     text,                                   -- e.g. '138', '05/1'
  name         text not null,                          -- e.g. 'Maharagama - Pettah'
  start_point  text not null,
  end_point    text not null,
  distance_km  numeric(7,2) not null check (distance_km > 0),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, org_id),
  unique (org_id, name)
);

-- ---------- Buses ----------
create table public.buses (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references public.organizations(id) on delete cascade,
  reg_no                  text not null,               -- stored upper-case, e.g. 'NB-1234'
  nickname                text,
  default_route_id        uuid,
  seats                   smallint check (seats between 1 and 120),
  fuel_type               text not null default 'diesel' check (fuel_type in ('diesel', 'petrol', 'electric')),
  permit_no               text,
  permit_expiry           date,                         -- NTC / Provincial route permit
  insurance_expiry        date,
  revenue_licence_expiry  date,
  emission_test_expiry    date,                         -- suggested addition
  fitness_cert_expiry     date,                         -- suggested addition
  active                  boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (id, org_id),
  unique (org_id, reg_no),
  foreign key (default_route_id, org_id) references public.routes(id, org_id) on delete set null (default_route_id)
);

-- ---------- Fare values used by this owner's ticket books ----------
-- Gives the conductor one big button per book (Rs.30, Rs.50 ...).
create table public.fare_values (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  amount      numeric(10,2) not null check (amount > 0),
  sort_order  smallint not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (org_id, amount)
);

-- ---------- Staff (drivers, conductors) ----------
create table public.staff (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references public.organizations(id) on delete cascade,
  user_id                 uuid references auth.users(id) on delete set null,  -- null = no login
  full_name               text not null,
  phone                   text,
  nic                     text,
  role                    public.staff_role not null,
  pay_type                public.pay_type not null default 'daily',
  pay_rate                numeric(10,2) not null default 0 check (pay_rate >= 0), -- Rs/day, Rs/trip or %
  default_bus_id          uuid,
  driving_licence_expiry  date,
  active                  boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (id, org_id),
  unique (org_id, user_id),
  foreign key (default_bus_id, org_id) references public.buses(id, org_id) on delete set null (default_bus_id)
);
create index on public.staff (user_id);

-- ---------- Duty days (one bus, one date, one crew) ----------
create table public.duty_days (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organizations(id) on delete cascade,
  bus_id          uuid not null,
  duty_date       date not null default public.today_lk(),
  route_id        uuid,
  driver_id       uuid,
  conductor_id    uuid,
  start_odometer  integer check (start_odometer >= 0),
  end_odometer    integer,
  km              integer generated always as (end_odometer - start_odometer) stored,
  status          public.duty_status not null default 'planned',
  notes           text,
  created_by      uuid references auth.users(id) on delete set null default auth.uid(),
  closed_at       timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (bus_id, duty_date),
  check (end_odometer is null or start_odometer is null or end_odometer >= start_odometer),
  check (end_odometer is null or start_odometer is null or end_odometer - start_odometer <= 1500),
  foreign key (bus_id, org_id)       references public.buses(id, org_id) on delete cascade,
  foreign key (route_id, org_id)     references public.routes(id, org_id) on delete set null (route_id),
  foreign key (driver_id, org_id)    references public.staff(id, org_id) on delete set null (driver_id),
  foreign key (conductor_id, org_id) references public.staff(id, org_id) on delete set null (conductor_id)
);
create index on public.duty_days (org_id, duty_date);
create index on public.duty_days (conductor_id, duty_date);
create index on public.duty_days (driver_id, duty_date);

-- ---------- Trips ----------
-- org_id / bus_id / route_id are filled from the duty day by a trigger.
create table public.trips (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organizations(id) on delete cascade,
  duty_day_id     uuid not null references public.duty_days(id) on delete cascade,
  bus_id          uuid not null references public.buses(id) on delete cascade,
  route_id        uuid references public.routes(id) on delete set null,
  trip_no         smallint not null check (trip_no between 1 and 50),
  direction       public.trip_direction not null,
  start_time      timestamptz not null default now(),
  end_time        timestamptz,
  status          public.trip_status not null default 'in_progress',
  cash_no_ticket  numeric(10,2) not null default 0 check (cash_no_ticket >= 0),  -- declared by conductor
  notes           text,
  created_by      uuid references auth.users(id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (duty_day_id, trip_no),
  check (end_time is null or end_time >= start_time)
);
create index on public.trips (org_id, start_time);
create index on public.trips (bus_id, start_time);
create index on public.trips (route_id, direction, start_time);   -- for "far below average" alerts later

-- ---------- Ticket book readings per fare value ----------
-- start_serial = number of the top (unsold) ticket when the trip starts
-- end_serial   = number of the top (unsold) ticket when the trip ends
-- tickets sold = end_serial - start_serial.  A book change mid-trip = 2 rows.
create table public.trip_ticket_entries (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  trip_id       uuid not null references public.trips(id) on delete cascade,
  fare_value    numeric(10,2) not null check (fare_value > 0),
  start_serial  integer not null check (start_serial >= 0),
  end_serial    integer not null,
  ticket_count  integer generated always as (end_serial - start_serial) stored,
  amount        numeric(12,2) generated always as ((end_serial - start_serial) * fare_value) stored,
  created_by    uuid references auth.users(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (end_serial >= start_serial),
  check (end_serial - start_serial <= 2000)
);
create index on public.trip_ticket_entries (trip_id);

-- ---------- Photos of ticket book pages ----------
create table public.trip_photos (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  trip_id       uuid not null references public.trips(id) on delete cascade,
  storage_path  text not null unique,           -- bucket 'trip-photos', path '<org_id>/...'
  uploaded_by   uuid references auth.users(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now()
);
create index on public.trip_photos (trip_id);

-- ---------- Expenses ----------
create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  bus_id        uuid not null,
  duty_day_id   uuid references public.duty_days(id) on delete set null,
  expense_date  date not null default public.today_lk(),
  category      public.expense_category not null,
  amount        numeric(12,2) not null check (amount > 0),
  odometer      integer check (odometer >= 0),
  litres        numeric(7,2) check (litres > 0),
  note          text,
  receipt_path  text,                            -- bucket 'receipts', path '<org_id>/...'
  entered_by    uuid references auth.users(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (category <> 'fuel' or (odometer is not null and litres is not null)),
  foreign key (bus_id, org_id) references public.buses(id, org_id) on delete cascade
);
create index on public.expenses (org_id, expense_date);
create index on public.expenses (bus_id, category, odometer);   -- fuel efficiency later

-- ---------- Staff payments ----------
create table public.staff_payments (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations(id) on delete cascade,
  staff_id     uuid not null,
  bus_id       uuid,
  duty_day_id  uuid references public.duty_days(id) on delete set null,
  pay_date     date not null default public.today_lk(),
  kind         public.payment_kind not null,
  amount       numeric(12,2) not null check (amount > 0),
  note         text,
  entered_by   uuid references auth.users(id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  foreign key (staff_id, org_id) references public.staff(id, org_id) on delete cascade,
  foreign key (bus_id, org_id)   references public.buses(id, org_id) on delete set null (bus_id)
);
create index on public.staff_payments (org_id, pay_date);
create index on public.staff_payments (staff_id, pay_date);

-- ---------- updated_at triggers ----------
create trigger trg_upd before update on public.organizations       for each row execute function public.set_updated_at();
create trigger trg_upd before update on public.routes              for each row execute function public.set_updated_at();
create trigger trg_upd before update on public.buses               for each row execute function public.set_updated_at();
create trigger trg_upd before update on public.staff               for each row execute function public.set_updated_at();
create trigger trg_upd before update on public.duty_days           for each row execute function public.set_updated_at();
create trigger trg_upd before update on public.trips               for each row execute function public.set_updated_at();
create trigger trg_upd before update on public.trip_ticket_entries for each row execute function public.set_updated_at();
create trigger trg_upd before update on public.expenses            for each row execute function public.set_updated_at();

-- ---------- Normalise bus reg_no ----------
create or replace function public.normalise_bus()
returns trigger language plpgsql
as $$ begin new.reg_no := upper(regexp_replace(trim(new.reg_no), '\s+', '-', 'g')); return new; end $$;
create trigger trg_normalise before insert or update of reg_no on public.buses
  for each row execute function public.normalise_bus();

-- ---------- Profile row for every new auth user ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, new.raw_user_meta_data->>'full_name', coalesce(new.phone, new.raw_user_meta_data->>'phone'))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- >>>>>>>>>> 20261207000200_rls_and_rules.sql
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
  if (select auth.uid()) is not null and not public.is_org_owner(new.org_id) then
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

-- >>>>>>>>>> 20261207000300_storage.sql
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

-- >>>>>>>>>> 20261207000400_report_views.sql
-- =====================================================================
-- 0400  REPORT VIEWS  (security_invoker → the caller's RLS applies)
-- Profit (Phase 1) = ticket income + no-ticket cash − expenses − wages
-- Advances are NOT counted as cost (they are recovered later as deductions).
-- =====================================================================

create view public.v_trip_income with (security_invoker = true) as
select
  t.id            as trip_id,
  t.org_id,
  t.bus_id,
  t.duty_day_id,
  dd.duty_date,
  t.route_id,
  t.trip_no,
  t.direction,
  t.start_time,
  t.end_time,
  t.status,
  coalesce(e.tickets, 0)        as tickets,
  coalesce(e.ticket_income, 0)  as ticket_income,
  t.cash_no_ticket,
  coalesce(e.ticket_income, 0) + t.cash_no_ticket as total_income,
  (select count(*) from public.trip_photos p where p.trip_id = t.id) as photo_count
from public.trips t
join public.duty_days dd on dd.id = t.duty_day_id
left join lateral (
  select sum(x.ticket_count) as tickets, sum(x.amount) as ticket_income
  from public.trip_ticket_entries x where x.trip_id = t.id
) e on true
where t.status <> 'cancelled';

create view public.v_bus_daily_summary with (security_invoker = true) as
with inc as (
  select org_id, bus_id, duty_date as day, count(*) as trips, sum(total_income) as income
  from public.v_trip_income group by 1, 2, 3
), exp as (
  select org_id, bus_id, expense_date as day, sum(amount) as expenses,
         sum(amount) filter (where category = 'fuel') as fuel_cost,
         sum(litres) as fuel_litres
  from public.expenses group by 1, 2, 3
), wag as (
  select org_id, bus_id, pay_date as day,
         sum(case kind when 'wage' then amount when 'bonus' then amount else 0 end) as wages
  from public.staff_payments where bus_id is not null group by 1, 2, 3
), dist as (
  select org_id, bus_id, duty_date as day, sum(km) as km from public.duty_days group by 1, 2, 3
), k as (
  select org_id, bus_id, day from inc  union
  select org_id, bus_id, day from exp  union
  select org_id, bus_id, day from wag  union
  select org_id, bus_id, day from dist
)
select
  k.org_id, k.bus_id, k.day,
  coalesce(inc.trips, 0)        as trips,
  coalesce(inc.income, 0)       as income,
  coalesce(exp.expenses, 0)     as expenses,
  coalesce(exp.fuel_cost, 0)    as fuel_cost,
  coalesce(exp.fuel_litres, 0)  as fuel_litres,
  coalesce(wag.wages, 0)        as wages,
  coalesce(inc.income, 0) - coalesce(exp.expenses, 0) - coalesce(wag.wages, 0) as profit,
  dist.km
from k
left join inc  using (org_id, bus_id, day)
left join exp  using (org_id, bus_id, day)
left join wag  using (org_id, bus_id, day)
left join dist using (org_id, bus_id, day);

grant select on public.v_trip_income, public.v_bus_daily_summary to authenticated;
revoke all on public.v_trip_income, public.v_bus_daily_summary from anon;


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

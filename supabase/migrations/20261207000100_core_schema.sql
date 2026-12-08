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

-- =====================================================================
-- RLS TEST  — paste into Supabase SQL Editor and Run.
-- Creates throw-away users/orgs, checks every permission rule, then
-- DELETES everything it created. Safe to run many times.
-- Result: a table of PASS / FAIL rows. Everything should be PASS.
-- =====================================================================

drop table if exists pg_temp._t;
create temp table _t (n serial, test text, result text, detail text);

-- Run `q` as user `uid` (null = anonymous visitor); expect it to succeed
create or replace function pg_temp.expect_ok(label text, uid uuid, q text) returns void
language plpgsql as $$
begin
  begin
    perform set_config('request.jwt.claims',
      coalesce(json_build_object('sub', uid, 'role', 'authenticated')::text, '{"role":"anon"}'), true);
    execute case when uid is null then 'set role anon' else 'set role authenticated' end;
    execute q;
    reset role;
    insert into _t (test, result) values (label, 'PASS');
  exception when others then
    reset role;
    insert into _t (test, result, detail) values (label, 'FAIL', sqlerrm);
  end;
end $$;

-- Expect `q` to be refused (error, or zero rows changed)
create or replace function pg_temp.expect_denied(label text, uid uuid, q text) returns void
language plpgsql as $$
declare rows int;
begin
  begin
    perform set_config('request.jwt.claims',
      coalesce(json_build_object('sub', uid, 'role', 'authenticated')::text, '{"role":"anon"}'), true);
    execute case when uid is null then 'set role anon' else 'set role authenticated' end;
    execute q;
    get diagnostics rows = row_count;
    reset role;
    if rows = 0 then
      insert into _t (test, result, detail) values (label, 'PASS', 'no rows affected');
    else
      insert into _t (test, result, detail) values (label, 'FAIL', 'was allowed! rows=' || rows);
    end if;
  exception when others then
    reset role;
    insert into _t (test, result, detail) values (label, 'PASS', sqlerrm);
  end;
end $$;

-- Expect the single value returned by `q` to equal `expected`
create or replace function pg_temp.expect_value(label text, uid uuid, q text, expected text) returns void
language plpgsql as $$
declare got text;
begin
  begin
    perform set_config('request.jwt.claims',
      coalesce(json_build_object('sub', uid, 'role', 'authenticated')::text, '{"role":"anon"}'), true);
    execute case when uid is null then 'set role anon' else 'set role authenticated' end;
    execute q into got;
    reset role;
    insert into _t (test, result, detail)
    values (label, case when got is not distinct from expected then 'PASS' else 'FAIL' end,
            'expected ' || coalesce(expected, 'null') || ', got ' || coalesce(got, 'null'));
  exception when others then
    reset role;
    insert into _t (test, result, detail) values (label, 'FAIL', sqlerrm);
  end;
end $$;

do $test$
declare
  owner_a uuid := gen_random_uuid();
  owner_b uuid := gen_random_uuid();
  cond    uuid := gen_random_uuid();
  drv     uuid := gen_random_uuid();
  org_a uuid; org_b uuid; route_a uuid := gen_random_uuid(); bus_a uuid := gen_random_uuid();
  st_c uuid := gen_random_uuid(); st_d uuid := gen_random_uuid();
  duty uuid := gen_random_uuid(); old_duty uuid := gen_random_uuid();
  trip uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role) values
    (owner_a, 'rls-owner-a@test.invalid', 'authenticated', 'authenticated'),
    (owner_b, 'rls-owner-b@test.invalid', 'authenticated', 'authenticated'),
    (cond,    'rls-cond@test.invalid',    'authenticated', 'authenticated'),
    (drv,     'rls-driver@test.invalid',  'authenticated', 'authenticated');

  -- ---------- Owner A sets up ----------
  perform set_config('request.jwt.claims', json_build_object('sub', owner_a, 'role', 'authenticated')::text, true);
  set role authenticated;
  org_a := public.create_organization('RLS Test Org A');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', owner_b, 'role', 'authenticated')::text, true);
  set role authenticated;
  org_b := public.create_organization('RLS Test Org B');
  reset role;

  perform pg_temp.expect_ok('01 Owner adds a route', owner_a, format(
    $q$insert into public.routes (id, org_id, route_no, name, start_point, end_point, distance_km)
       values (%L, %L, '138', 'Maharagama - Pettah', 'Maharagama', 'Pettah', 18.5)$q$, route_a, org_a));
  perform pg_temp.expect_ok('02 Owner adds a bus', owner_a, format(
    $q$insert into public.buses (id, org_id, reg_no, default_route_id) values (%L, %L, 'nb 1234', %L)$q$,
    bus_a, org_a, route_a));
  perform pg_temp.expect_value('03 Bus reg no is normalised', owner_a, format(
    'select reg_no from public.buses where id = %L', bus_a), 'NB-1234');
  perform pg_temp.expect_ok('04 Owner adds conductor + driver', owner_a, format(
    $q$insert into public.staff (id, org_id, user_id, full_name, role) values
       (%L, %L, %L, 'Test Conductor', 'conductor'), (%L, %L, %L, 'Test Driver', 'driver')$q$,
    st_c, org_a, cond, st_d, org_a, drv));
  perform pg_temp.expect_ok('05 Owner assigns today''s duty', owner_a, format(
    $q$insert into public.duty_days (id, org_id, bus_id, duty_date, route_id, driver_id, conductor_id)
       values (%L, %L, %L, public.today_lk(), %L, %L, %L)$q$, duty, org_a, bus_a, route_a, st_d, st_c));
  perform pg_temp.expect_ok('06 Owner creates an old duty (3 days ago)', owner_a, format(
    $q$insert into public.duty_days (id, org_id, bus_id, duty_date, driver_id, conductor_id)
       values (%L, %L, %L, public.today_lk() - 3, %L, %L)$q$, old_duty, org_a, bus_a, st_d, st_c));

  -- ---------- Tenant isolation ----------
  perform pg_temp.expect_value('07 Owner B cannot see Owner A''s buses', owner_b,
    format('select count(*)::text from public.buses where org_id = %L', org_a), '0');
  perform pg_temp.expect_denied('08 Owner B cannot add a bus to Org A', owner_b, format(
    $q$insert into public.buses (org_id, reg_no) values (%L, 'XX-9999')$q$, org_a));
  perform pg_temp.expect_denied('09 Owner B cannot delete Org A''s bus', owner_b, format(
    'delete from public.buses where id = %L', bus_a));
  perform pg_temp.expect_denied('10 Anonymous visitor cannot read buses', null,
    'select * from public.buses');

  -- ---------- Conductor ----------
  perform pg_temp.expect_value('11 Conductor sees today''s duty', cond, format(
    'select count(*)::text from public.duty_days where id = %L', duty), '1');
  perform pg_temp.expect_ok('12 Conductor sets start odometer', cond, format(
    'update public.duty_days set start_odometer = 120000 where id = %L', duty));
  perform pg_temp.expect_denied('13 Conductor cannot change the duty''s driver', cond, format(
    'update public.duty_days set driver_id = null where id = %L', duty));
  perform pg_temp.expect_ok('14 Conductor starts a trip', cond, format(
    $q$insert into public.trips (id, duty_day_id, direction) values (%L, %L, 'up')$q$, trip, duty));
  perform pg_temp.expect_value('15 Trip got trip_no 1 and the bus id', owner_a, format(
    'select trip_no || '':'' || (bus_id = %L) from public.trips where id = %L', bus_a, trip), '1:true');
  perform pg_temp.expect_value('16 Duty became active', owner_a, format(
    'select status::text from public.duty_days where id = %L', duty), 'active');
  perform pg_temp.expect_ok('17 Conductor enters ticket serials', cond, format(
    $q$insert into public.trip_ticket_entries (trip_id, fare_value, start_serial, end_serial)
       values (%L, 50, 1000, 1040), (%L, 100, 500, 510)$q$, trip, trip));
  perform pg_temp.expect_denied('18 End serial below start is refused', cond, format(
    $q$insert into public.trip_ticket_entries (trip_id, fare_value, start_serial, end_serial)
       values (%L, 30, 200, 150)$q$, trip));
  perform pg_temp.expect_ok('19 Conductor declares no-ticket cash and ends trip', cond, format(
    $q$update public.trips set cash_no_ticket = 250, end_time = now(), status = 'completed' where id = %L$q$, trip));
  perform pg_temp.expect_value('20 Trip income = 40x50 + 10x100 + 250 = 3250', owner_a, format(
    'select total_income::int::text from public.v_trip_income where trip_id = %L', trip), '3250');
  perform pg_temp.expect_denied('21 Conductor cannot add a trip to an old duty', cond, format(
    $q$insert into public.trips (duty_day_id, direction) values (%L, 'up')$q$, old_duty));
  perform pg_temp.expect_denied('22 Conductor cannot delete a trip', cond, format(
    'delete from public.trips where id = %L', trip));
  perform pg_temp.expect_ok('23 Conductor adds a repair expense', cond, format(
    $q$insert into public.expenses (bus_id, category, amount) values (%L, 'repair', 1500)$q$, bus_a));
  perform pg_temp.expect_denied('24 Conductor cannot add a staff payment', cond, format(
    $q$insert into public.staff_payments (org_id, staff_id, kind, amount) values (%L, %L, 'wage', 5000)$q$, org_a, st_c));
  perform pg_temp.expect_denied('25 Conductor cannot add a bus', cond, format(
    $q$insert into public.buses (org_id, reg_no) values (%L, 'ZZ-0001')$q$, org_a));

  -- ---------- Driver ----------
  perform pg_temp.expect_denied('26 Driver cannot start a trip', drv, format(
    $q$insert into public.trips (duty_day_id, direction) values (%L, 'down')$q$, duty));
  perform pg_temp.expect_ok('27 Driver adds a fuel expense', drv, format(
    $q$insert into public.expenses (bus_id, category, amount, odometer, litres)
       values (%L, 'fuel', 12000, 120050, 40)$q$, bus_a));
  perform pg_temp.expect_denied('28 Fuel without litres is refused', drv, format(
    $q$insert into public.expenses (bus_id, category, amount, odometer) values (%L, 'fuel', 5000, 120060)$q$, bus_a));
  perform pg_temp.expect_denied('29 Driver cannot add a repair expense', drv, format(
    $q$insert into public.expenses (bus_id, category, amount) values (%L, 'repair', 900)$q$, bus_a));
  perform pg_temp.expect_value('30 Driver sees only own expenses', drv,
    'select count(*)::text from public.expenses', '1');

  -- ---------- Closing the day ----------
  perform pg_temp.expect_denied('31 Cannot close day without end odometer', cond, format(
    $q$update public.duty_days set status = 'closed' where id = %L$q$, duty));
  perform pg_temp.expect_ok('32 Conductor closes the day', cond, format(
    $q$update public.duty_days set end_odometer = 120180, status = 'closed' where id = %L$q$, duty));
  perform pg_temp.expect_denied('33 After close, conductor cannot edit trip', cond, format(
    'update public.trips set cash_no_ticket = 0 where id = %L', trip));
  perform pg_temp.expect_ok('34 Owner can still correct a closed day', owner_a, format(
    'update public.trips set notes = ''checked'' where id = %L', trip));
  perform pg_temp.expect_value('35 Dashboard: income 3250, expenses 13500, km 180', owner_a, format(
    $q$select income::int || '/' || expenses::int || '/' || km
       from public.v_bus_daily_summary where bus_id = %L and day = public.today_lk()$q$, bus_a),
    '3250/13500/180');
  perform pg_temp.expect_value('36 Owner B sees nothing in Org A dashboard', owner_b, format(
    'select count(*)::text from public.v_bus_daily_summary where org_id = %L', org_a), '0');

  -- ---------- Clean up ----------
  delete from public.organizations where id in (org_a, org_b);
  delete from auth.users where id in (owner_a, owner_b, cond, drv);
end
$test$;

select n as "#", test, result, detail from _t
union all
select 999, '=== TOTAL ===',
       count(*) filter (where result = 'PASS') || ' PASS / ' || count(*) filter (where result = 'FAIL') || ' FAIL', null
from _t
order by 1;

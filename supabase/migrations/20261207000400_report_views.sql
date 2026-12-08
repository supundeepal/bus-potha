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

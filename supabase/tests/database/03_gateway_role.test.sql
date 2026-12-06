-- The collar/barn gateway may only INSERT readings: no select, update or delete.
--
-- Runs only when role "gateway", public.collar_readings and public.sensor_readings exist in
-- supabase/migrations; otherwise SKIPPED. Assumed role name: gateway (adjust when the SQL is added).
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select (
  exists (select 1 from pg_roles where rolname = 'gateway')
  and to_regclass('public.collar_readings') is not null
  and to_regclass('public.sensor_readings') is not null
) as ready \gset

\if :ready
  set local role gateway;
  select lives_ok($$ insert into public.collar_readings (cow_id, collar_id, seq) values ('test_gw_cow', 'test_gw_collar', 1) $$,
    'gateway can insert into collar_readings');
  select lives_ok($$ insert into public.sensor_readings (temp_c, humidity) values (22.5, 45) $$,
    'gateway can insert into sensor_readings');
  reset role;

  select ok(not has_table_privilege('gateway', 'public.collar_readings', 'SELECT'), 'gateway cannot select collar_readings');
  select ok(not has_table_privilege('gateway', 'public.collar_readings', 'UPDATE'), 'gateway cannot update collar_readings');
  select ok(not has_table_privilege('gateway', 'public.collar_readings', 'DELETE'), 'gateway cannot delete collar_readings');
  select ok(not has_table_privilege('gateway', 'public.sensor_readings', 'SELECT'), 'gateway cannot select sensor_readings');
  select ok(not has_table_privilege('gateway', 'public.sensor_readings', 'UPDATE'), 'gateway cannot update sensor_readings');
  select ok(not has_table_privilege('gateway', 'public.sensor_readings', 'DELETE'), 'gateway cannot delete sensor_readings');
\else
  select skip('SKIPPED: role "gateway", collar_readings and sensor_readings are not created by supabase/migrations yet', 8);
\endif

select * from finish();
rollback;

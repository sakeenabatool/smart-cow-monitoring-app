-- Farmer A must not see farmer B's cows, readings or alerts (row-level security).
--
-- Runs only when the schema it needs exists in supabase/migrations; otherwise every test is SKIPPED
-- with the reason. Assumed schema (adjust to the real SQL when it is added):
--   public.cows(cow_id text, farmer_id uuid → auth.users)          RLS on
--   public.collar_readings(cow_id text, collar_id text, seq bigint, ...) RLS on
--   public.alerts(cow_id text, ...)                                  RLS on
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select (
  to_regclass('public.cows') is not null
  and to_regclass('public.collar_readings') is not null
  and to_regclass('public.alerts') is not null
  and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'cows' and column_name = 'farmer_id')
  and coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.cows')), false)
  and coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.collar_readings')), false)
  and coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.alerts')), false)
) as ready \gset

\if :ready
  -- fixtures (as the test owner, which bypasses RLS)
  insert into auth.users (id, email, aud, role) values
    ('00000000-0000-0000-0000-00000000000a', 'farmer-a@test.local', 'authenticated', 'authenticated'),
    ('00000000-0000-0000-0000-00000000000b', 'farmer-b@test.local', 'authenticated', 'authenticated');
  insert into public.cows (cow_id, farmer_id) values
    ('test_cow_a', '00000000-0000-0000-0000-00000000000a'),
    ('test_cow_b', '00000000-0000-0000-0000-00000000000b');
  insert into public.collar_readings (cow_id, collar_id, seq) values ('test_cow_b', 'test_collar_b', 1);
  insert into public.alerts (cow_id) values ('test_cow_b');

  -- act as farmer A
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

  select is((select count(*) from public.cows where cow_id = 'test_cow_b'), 0::bigint,
    'farmer A cannot select farmer B''s cows');
  select is((select count(*) from public.collar_readings where cow_id = 'test_cow_b'), 0::bigint,
    'farmer A cannot select farmer B''s collar readings');
  select is((select count(*) from public.alerts where cow_id = 'test_cow_b'), 0::bigint,
    'farmer A cannot select farmer B''s alerts');
\else
  select skip('SKIPPED: needs cows.farmer_id, collar_readings, alerts with RLS enabled in supabase/migrations (not in the repo yet)', 3);
\endif

select * from finish();
rollback;

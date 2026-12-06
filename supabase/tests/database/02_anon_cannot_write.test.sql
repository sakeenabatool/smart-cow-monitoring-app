-- The anonymous (publishable) key must not insert, update or delete farm data.
--
-- Runs only when public.cows and public.collar_readings exist in supabase/migrations; otherwise SKIPPED.
-- Note: supabase/02_add_cow.sql currently GRANTS insert on cows to anon — once the tables are in the
-- migrations, the "anon cannot insert into cows" test will fail until that grant is removed.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select (
  to_regclass('public.cows') is not null and to_regclass('public.collar_readings') is not null
) as ready \gset

\if :ready
  insert into public.cows (cow_id) values ('test_anon_cow');
  insert into public.collar_readings (cow_id, collar_id, seq) values ('test_anon_cow', 'test_anon_collar', 1);

  set local role anon;
  select throws_ok($$ insert into public.cows (cow_id) values ('test_anon_new') $$, '42501', null,
    'anon cannot insert into cows');
  select throws_ok($$ insert into public.collar_readings (cow_id, collar_id, seq) values ('test_anon_cow', 'test_anon_collar', 2) $$,
    '42501', null, 'anon cannot insert into collar_readings');
  -- update/delete: either refused outright or (under RLS) matching no rows; checked below as owner
  select lives_ok($$ do $b$ begin
      begin update public.cows set collar_id = 'hijacked' where cow_id = 'test_anon_cow'; exception when insufficient_privilege then null; end;
      begin delete from public.cows where cow_id = 'test_anon_cow'; exception when insufficient_privilege then null; end;
      begin delete from public.collar_readings where collar_id = 'test_anon_collar'; exception when insufficient_privilege then null; end;
    end $b$ $$, 'anon update/delete attempts run');
  reset role;

  select is((select collar_id from public.cows where cow_id = 'test_anon_cow'), null,
    'anon cannot update cows');
  select is((select count(*) from public.cows where cow_id = 'test_anon_cow'), 1::bigint,
    'anon cannot delete cows');
  select is((select count(*) from public.collar_readings where collar_id = 'test_anon_collar'), 1::bigint,
    'anon cannot delete collar readings');
\else
  select skip('SKIPPED: public.cows and public.collar_readings are not created by supabase/migrations yet', 6);
\endif

select * from finish();
rollback;

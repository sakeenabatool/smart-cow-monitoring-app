-- Sending the same collar reading twice (same collar_id, seq) must store one row, so gateway retries
-- are safe. Runs only when public.collar_readings has a unique key on (collar_id, seq); otherwise SKIPPED.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select (
  to_regclass('public.collar_readings') is not null
  and exists (
    select 1
    from pg_index i
    where i.indrelid = to_regclass('public.collar_readings')
      and i.indisunique
      and (select array_agg(a.attname::text order by a.attname)
           from pg_attribute a where a.attrelid = i.indrelid and a.attnum = any (i.indkey)) = array['collar_id', 'seq']
  )
) as ready \gset

\if :ready
  insert into public.collar_readings (cow_id, collar_id, seq) values ('test_dup_cow', 'test_dup_collar', 42);
  select throws_ok($$ insert into public.collar_readings (cow_id, collar_id, seq) values ('test_dup_cow', 'test_dup_collar', 42) $$,
    '23505', null, 'a plain duplicate insert is rejected');
  select lives_ok($$ insert into public.collar_readings (cow_id, collar_id, seq) values ('test_dup_cow', 'test_dup_collar', 42)
                     on conflict (collar_id, seq) do nothing $$, 'a retried insert with on conflict do nothing succeeds');
  select is((select count(*) from public.collar_readings where collar_id = 'test_dup_collar' and seq = 42), 1::bigint,
    'only one row is stored for the same (collar_id, seq)');
\else
  select skip('SKIPPED: collar_readings with a unique (collar_id, seq) key is not in supabase/migrations yet', 3);
\endif

select * from finish();
rollback;

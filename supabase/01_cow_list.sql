-- 01_cow_list.sql — CowPulse
-- Run in the Supabase dashboard → SQL Editor. Safe to run more than once.
--
-- Creates `public.cow_list`: one row per cow that has ever sent collar data.
-- The app reads only `cow_id` (it never shows cow names or tags).

-- 1) The view.
--    security_invoker = on: the view runs with the *caller's* permissions, so row-level
--    security on collar_readings applies. (Without it the view would run as its owner and
--    bypass RLS — Supabase's linter flags that as a "security definer view".)
drop view if exists public.cow_list;

create view public.cow_list
  with (security_invoker = on) as
select distinct cr.cow_id
from public.collar_readings as cr
where cr.cow_id is not null;

comment on view public.cow_list is 'Distinct cow_id values that have collar data (CowPulse app).';

-- 2) Let the app's API roles read the view.
grant select on public.cow_list to anon, authenticated;

-- 3) Because the view runs as the caller, the caller must also be able to read the base table.
grant select on public.collar_readings to anon, authenticated;

-- 4) Read policy on the base table. It only takes effect while RLS is enabled on
--    collar_readings; it does NOT enable RLS itself. Enabling RLS here could block the collars'
--    INSERTs if they write with the same publishable key — that hardening belongs to the
--    auth/RLS phase, together with matching INSERT rules.
drop policy if exists "cowpulse app can read collar readings" on public.collar_readings;

create policy "cowpulse app can read collar readings"
  on public.collar_readings
  for select
  to anon, authenticated
  using (true);

-- 5) Make the new view visible to the REST API immediately.
notify pgrst, 'reload schema';

-- Check (should list cow000 … cow009 for the test data):
-- select * from public.cow_list order by cow_id;

-- 02_add_cow.sql — CowPulse: register new cows from the app.
-- Run in the Supabase dashboard → SQL Editor, after 01_cow_list.sql. Safe to run more than once.
--
-- Design (minimal): reuse the existing public.cows table as the cow registry. The app inserts
-- only cow_id (required) and collar_id (optional). It never writes or shows name/tag/breed.
-- cow_list = cows that have sent readings  ∪  cows registered in public.cows.

-- 1) Registry table. Already exists in this project; created here only for a fresh database.
create table if not exists public.cows (
  cow_id    text primary key,
  name      text,
  tag       text,
  breed     text,
  collar_id text
);

-- 2) A cow registered from the app has only cow_id (+ maybe collar_id): let the other columns be empty.
alter table public.cows alter column name  drop not null;
alter table public.cows alter column tag   drop not null;
alter table public.cows alter column breed drop not null;
alter table public.cows alter column collar_id drop not null;

-- 3) No duplicate cow_ids: make sure cow_id is unique (the primary key already is; this only adds a
--    constraint if the table has neither a primary key nor a unique index on cow_id).
do $$
begin
  if not exists (
    select 1
    from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
    where i.indrelid = 'public.cows'::regclass
      and i.indisunique
      and i.indnkeyatts = 1
      and a.attname = 'cow_id'
  ) then
    alter table public.cows add constraint cows_cow_id_key unique (cow_id);
  end if;
end $$;

-- 4) cow_id format the app accepts: lowercase letters, digits, '-' or '_', 3–32 characters
--    (e.g. cow010). Existing ids (cow000…cow009) already match.
alter table public.cows drop constraint if exists cows_cow_id_format;
alter table public.cows
  add constraint cows_cow_id_format check (cow_id ~ '^[a-z0-9_-]{3,32}$');

-- 5) Permissions for the app (publishable key = anon role; signed-in users = authenticated).
--    Read: cow_id only is needed. Insert: only cow_id and collar_id (column-level grant), so the
--    app can never write names/tags. No update/delete from the app.
grant select on public.cows to anon, authenticated;
grant insert (cow_id, collar_id) on public.cows to anon, authenticated;

-- 6) RLS policies. They take effect only if RLS is enabled on public.cows (this script does not
--    enable it). Open to anyone with the publishable key for now — tighten in the auth/RLS phase
--    (e.g. to the farm's signed-in users).
drop policy if exists "cowpulse app can read cows" on public.cows;
create policy "cowpulse app can read cows"
  on public.cows for select
  to anon, authenticated
  using (true);

drop policy if exists "cowpulse app can register cows" on public.cows;
create policy "cowpulse app can register cows"
  on public.cows for insert
  to anon, authenticated
  with check (cow_id ~ '^[a-z0-9_-]{3,32}$');

-- 7) cow_list = cows with readings ∪ registered cows (UNION removes duplicates).
--    Same columns as before, so `create or replace` keeps the existing grants.
create or replace view public.cow_list
  with (security_invoker = on) as
select cr.cow_id from public.collar_readings as cr where cr.cow_id is not null
union
select c.cow_id from public.cows as c where c.cow_id is not null;

grant select on public.cow_list to anon, authenticated;

-- 8) Make the changes visible to the REST API immediately.
notify pgrst, 'reload schema';

-- Checks:
-- select * from public.cow_list order by cow_id;               -- cow000 … cow009
-- insert into public.cows (cow_id) values ('cow000');          -- should fail: duplicate key
-- insert into public.cows (cow_id) values ('Cow 10');          -- should fail: cows_cow_id_format

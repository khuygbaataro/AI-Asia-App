-- =====================================================================
-- Amar - 0003_admin.sql
-- Admin panel: published content (moods, exercises, tests, organizations,
-- app texts), its history, and the list of admins.
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query -> paste this
-- whole file -> Run. Does not depend on 0001 / 0002.
-- Then add yourself as the first owner (use your own Google address):
--
--   insert into amar_private.admins (email, role) values ('you@example.com', 'owner');
--
-- Agents never run this against a server.
--
-- PRIVACY: this file stores app content and admin email addresses only.
-- No user data: mood, test answers, journal, sleep and stress NEVER reach
-- this database, so admins cannot see them.
--
-- SECURITY MODEL:
--  * public.content_live is readable by everyone (it is what the app shows).
--  * Nobody can write to any table directly. All writes go through
--    SECURITY DEFINER functions that check the caller is an admin.
--  * The caller's email is taken from their Google identity on the server,
--    never from a value the client sends. An email+password account that
--    reuses an admin's address is therefore not an admin.
--
-- The file is safe to re-run.
-- =====================================================================

create schema if not exists amar_private;
revoke all on schema amar_private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists amar_private.admins (
  email       text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+$'),
  role        text not null check (role in ('owner', 'editor')),
  added_by    text,
  created_at  timestamptz not null default now()
);

-- What the app reads. doc = null means "use the content bundled in the app".
create table if not exists public.content_live (
  section     text primary key check (section in ('library', 'tests', 'organizations', 'texts')),
  version     integer not null check (version > 0),
  doc         jsonb,
  updated_at  timestamptz not null default now()
);

-- Append-only history.
create table if not exists amar_private.content_versions (
  section     text not null,
  version     integer not null,
  doc         jsonb,
  note        text not null default '',
  author      text not null,
  created_at  timestamptz not null default now(),
  primary key (section, version)
);

alter table amar_private.admins           enable row level security;
alter table amar_private.content_versions enable row level security;
alter table public.content_live           enable row level security;

drop policy if exists content_live_read on public.content_live;
create policy content_live_read on public.content_live
  for select to anon, authenticated using (true);

revoke all on public.content_live from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.content_live to anon, authenticated;

-- ---------------------------------------------------------------------
-- Private helpers
-- ---------------------------------------------------------------------
create or replace function amar_private.google_email()
returns text language sql stable security definer set search_path = '' as $$
  select lower(i.identity_data ->> 'email')
  from auth.identities i
  where i.user_id = (select auth.uid()) and i.provider = 'google'
  limit 1
$$;

create or replace function amar_private.admin_role()
returns text language sql stable security definer set search_path = '' as $$
  select a.role from amar_private.admins a where a.email = amar_private.google_email()
$$;

create or replace function amar_private.require_admin(p_owner boolean default false)
returns void language plpgsql stable security definer set search_path = '' as $$
declare
  r text := amar_private.admin_role();
begin
  if r is null or (p_owner and r <> 'owner') then
    raise exception 'not_admin' using errcode = '42501';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- API
-- ---------------------------------------------------------------------

-- {email, role}; role is null when the caller is not an admin.
create or replace function public.admin_me()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('email', amar_private.google_email(), 'role', amar_private.admin_role())
$$;

-- Publishes a new version. p_base is the version the admin started from
-- (0 = never published): if someone else published in between -> 'conflict'.
create or replace function public.admin_publish(p_section text, p_doc jsonb, p_base integer, p_note text default '')
returns integer language plpgsql security definer set search_path = '' as $$
declare
  cur  integer;
  nxt  integer;
  body jsonb := nullif(p_doc, 'null'::jsonb);
begin
  perform amar_private.require_admin();
  if p_section is null or p_section not in ('library', 'tests', 'organizations', 'texts') then
    raise exception 'bad_section';
  end if;
  if body is not null and octet_length(body::text) > 1000000 then
    raise exception 'too_large';
  end if;
  perform pg_advisory_xact_lock(hashtext('amar.content.' || p_section));
  select version into cur from public.content_live where section = p_section;
  if coalesce(cur, 0) <> coalesce(p_base, 0) then
    raise exception 'conflict';
  end if;
  nxt := coalesce(cur, 0) + 1;
  insert into amar_private.content_versions (section, version, doc, note, author)
  values (p_section, nxt, body, left(coalesce(p_note, ''), 200), amar_private.google_email());
  insert into public.content_live (section, version, doc, updated_at)
  values (p_section, nxt, body, now())
  on conflict (section) do update
    set version = excluded.version, doc = excluded.doc, updated_at = excluded.updated_at;
  return nxt;
end $$;

create or replace function public.admin_history()
returns table (section text, version integer, note text, author text, created_at timestamptz, is_default boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform amar_private.require_admin();
  return query
    select v.section, v.version, v.note, v.author, v.created_at, v.doc is null
    from amar_private.content_versions v
    order by v.created_at desc, v.version desc
    limit 100;
end $$;

create or replace function public.admin_version(p_section text, p_version integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  d jsonb;
begin
  perform amar_private.require_admin();
  select v.doc into d from amar_private.content_versions v
  where v.section = p_section and v.version = p_version;
  if not found then
    raise exception 'not_found';
  end if;
  return d;
end $$;

create or replace function public.admin_list()
returns table (email text, role text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform amar_private.require_admin(true);
  return query select a.email, a.role, a.created_at from amar_private.admins a order by a.created_at, a.email;
end $$;

create or replace function public.admin_set(p_email text, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(btrim(p_email));
begin
  perform amar_private.require_admin(true);
  lock table amar_private.admins in share row exclusive mode;
  insert into amar_private.admins (email, role, added_by)
  values (e, p_role, amar_private.google_email())
  on conflict (email) do update set role = excluded.role;
  if not exists (select 1 from amar_private.admins a where a.role = 'owner') then
    raise exception 'last_owner';
  end if;
end $$;

create or replace function public.admin_remove(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform amar_private.require_admin(true);
  lock table amar_private.admins in share row exclusive mode;
  delete from amar_private.admins a where a.email = lower(btrim(p_email));
  if not exists (select 1 from amar_private.admins a where a.role = 'owner') then
    raise exception 'last_owner';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Grants: functions are executable by everyone by default, so revoke first.
-- ---------------------------------------------------------------------
revoke all on function
  amar_private.google_email(), amar_private.admin_role(), amar_private.require_admin(boolean),
  public.admin_me(), public.admin_publish(text, jsonb, integer, text), public.admin_history(),
  public.admin_version(text, integer), public.admin_list(), public.admin_set(text, text), public.admin_remove(text)
  from public, anon, authenticated;

grant execute on function
  public.admin_me(), public.admin_publish(text, jsonb, integer, text), public.admin_history(),
  public.admin_version(text, integer), public.admin_list(), public.admin_set(text, text), public.admin_remove(text)
  to authenticated;

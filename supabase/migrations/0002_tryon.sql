-- =====================================================================
-- Amar - 0002_tryon.sql
-- Pro mode: per-user DAILY LIMIT for AI try-on and AI figure creation.
--
-- HOW TO RUN: run 0001_avatar.sql first (this file uses amar_private.*).
-- Supabase Dashboard -> SQL Editor -> New query -> paste this whole
-- file -> Run. Agents never run this against a server. Safe to re-run.
--
-- PRIVACY: this table stores ONLY user_id, day, kind and a counter.
-- No images, no body measurements, no item ids, no request data.
-- Rows are removed with the account (on delete cascade from auth.users,
-- which delete_my_account() deletes).
--
-- SECURITY MODEL (same as 0001):
--  * RLS on. Users can only SELECT their own rows.
--  * No INSERT/UPDATE/DELETE grants. The only write path is the
--    SECURITY DEFINER function consume_tryon() with an empty search_path.
--  * There is deliberately NO client-callable "refund" function: a user
--    could call it directly through the Data API to reset their limit.
--    The API calls consume_tryon() only after the request is validated.
--  * Day = amar_private.econ_day() (Asia/Ulaanbaatar, 04:00 boundary).
-- =====================================================================

-- Limits live in the private config table (change without redeploying):
--   update amar_private.app_config set value = '20' where key = 'tryon_daily_limit';
insert into amar_private.app_config (key, value) values
  ('tryon_daily_limit',  '15'),
  ('avatar_daily_limit', '3')
on conflict (key) do nothing;

create table if not exists public.tryon_usage (
  user_id  uuid    not null references auth.users (id) on delete cascade,
  day      date    not null,
  kind     text    not null check (kind in ('tryon', 'avatar')),
  count    integer not null default 0 check (count >= 0),
  primary key (user_id, day, kind)
);

alter table public.tryon_usage enable row level security;

drop policy if exists tryon_usage_select_own on public.tryon_usage;
create policy tryon_usage_select_own on public.tryon_usage
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.tryon_usage from public, anon, authenticated;
grant select on table public.tryon_usage to authenticated;

create or replace function amar_private.tryon_limit(p_kind text)
returns integer language sql stable set search_path = '' as $$
  select coalesce(
    (select (c.value #>> '{}')::integer from amar_private.app_config c
      where c.key = case p_kind when 'avatar' then 'avatar_daily_limit' else 'tryon_daily_limit' end),
    case p_kind when 'avatar' then 3 else 15 end)
$$;

-- consume_tryon(kind): +1 for today if under the limit.
-- Returns {ok:true, used, limit, remaining} or {ok:false, reason:'limit', limit}.
create or replace function public.consume_tryon(p_kind text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid  uuid    := amar_private.require_uid();
  lim  integer;
  d    date    := amar_private.econ_day();
  used integer;
begin
  if p_kind is null or p_kind not in ('tryon', 'avatar') then
    raise exception 'bad_kind' using errcode = '22023';
  end if;
  lim := amar_private.tryon_limit(p_kind);

  insert into public.tryon_usage as u (user_id, day, kind, count)
  values (uid, d, p_kind, 1)
  on conflict (user_id, day, kind)
    do update set count = u.count + 1
    where u.count < lim
  returning u.count into used;

  if used is null or used > lim then
    return jsonb_build_object('ok', false, 'reason', 'limit', 'limit', lim);
  end if;
  return jsonb_build_object('ok', true, 'used', used, 'limit', lim, 'remaining', lim - used);
end;
$$;

revoke all on function public.consume_tryon(text) from public, anon;
grant execute on function public.consume_tryon(text) to authenticated;

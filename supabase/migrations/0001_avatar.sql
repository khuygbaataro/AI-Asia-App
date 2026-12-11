-- =====================================================================
-- Amar - 0001_avatar.sql
-- Avatar, gems ("эрдэнэ") and wardrobe for the test prototype.
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query -> paste this
-- whole file -> Run. Then paste supabase/seed_catalog.sql and Run.
-- Agents never run this against a server.
--
-- PRIVACY (CLAUDE.md rule 5): the cloud stores ONLY the display name,
-- avatar config, gem ledger and owned/equipped items. Mood, test answers,
-- journal, sleep and stress NEVER reach this database. Ledger refs are
-- generic ('step_1', 'bonus_all3', 'total_7', item ids) and never contain
-- mood, exercise or journal ids.
--
-- SECURITY MODEL:
--  * RLS on every table. Users can only SELECT their own rows.
--  * Clients have no INSERT/UPDATE/DELETE on any table. All writes go
--    through SECURITY DEFINER functions with an empty search_path and
--    fully-qualified names.
--  * Economy rules mirror src/economy/rules.ts (keep both in sync):
--    welcome 120; 10 per daily step (1..3) + 10 when all three are done
--    (max 40/day); one-time bonuses 30/70/100 at 3/7/14 TOTAL active days
--    (not consecutive, no "streak broken" state); purchases are the only
--    debit; nothing is ever deducted for missed days.
--  * Day = Asia/Ulaanbaatar local date with a 04:00 boundary (same as the
--    app's daily-steps logic).
--  * Idempotent: unique (user_id, kind, ref, day) on the ledger.
--
-- The file is safe to re-run (create if not exists / create or replace).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Private schema: helpers and config, not exposed through the Data API.
-- ---------------------------------------------------------------------
create schema if not exists amar_private;
revoke all on schema amar_private from public, anon, authenticated;

create table if not exists amar_private.app_config (
  key   text primary key,
  value jsonb not null
);

-- test_mode = true allows dev_grant (+200 test gems). Set to false before
-- a real release:  update amar_private.app_config set value = 'false' where key = 'test_mode';
insert into amar_private.app_config (key, value)
values ('test_mode', 'true')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

-- Shop catalog. Seeded from content/draft/catalog.json via
-- supabase/seed_catalog.sql (regenerate: node scripts/gen-seed-catalog.js).
create table if not exists public.catalog (
  id        text primary key check (id ~ '^[a-z0-9-]{3,64}$'),
  category  text not null check (category in ('deel', 'top', 'bottom', 'shoes')),
  color_id  text not null,
  price     integer not null check (price >= 0),
  free      boolean not null,
  mesh3d    text not null,
  layers2d  text[] not null default '{}',
  name_key  text not null,
  active    boolean not null default true,
  check ((free and price = 0) or (not free and price > 0))
);

-- One profile per user: avatar display name + avatar config only.
-- No body numbers (weight/height/BMI) - body is one of 3 shapes.
create table if not exists public.profiles (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  display_name   text not null,
  avatar_config  jsonb not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.owned_items (
  user_id      uuid not null references auth.users (id) on delete cascade,
  item_id      text not null references public.catalog (id),
  acquired_at  timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table if not exists public.equipped_items (
  user_id  uuid not null references auth.users (id) on delete cascade,
  slot     text not null check (slot in ('deel', 'top', 'bottom', 'shoes')),
  item_id  text not null references public.catalog (id),
  primary key (user_id, slot)
);

-- Append-only gem ledger. Balance = sum(amount).
create table if not exists public.gem_ledger (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('welcome', 'step', 'all_steps', 'total_days', 'purchase', 'test_grant')),
  ref         text not null check (char_length(ref) between 1 and 64),
  day         date not null,
  amount      integer not null,
  -- no timestamp column on purpose: the exact time of a step would reveal when
  -- the user logged mood/journal. `day` is enough (consent text says day + count).
  constraint gem_ledger_once unique (user_id, kind, ref, day),
  -- purchases are the only debit; everything else is a positive credit
  check ((kind = 'purchase' and amount < 0) or (kind <> 'purchase' and amount > 0)),
  -- only generic refs are allowed
  check (
    (kind = 'welcome'    and ref = 'welcome') or
    (kind = 'step'       and ref in ('step_1', 'step_2', 'step_3')) or
    (kind = 'all_steps'  and ref = 'bonus_all3') or
    (kind = 'total_days' and ref in ('total_3', 'total_7', 'total_14')) or
    (kind = 'test_grant' and ref = 'test_grant') or
    (kind = 'purchase')
  )
);

create index if not exists gem_ledger_user_kind_day on public.gem_ledger (user_id, kind, day);

-- ---------------------------------------------------------------------
-- Row Level Security: read own rows only; no direct writes.
-- ---------------------------------------------------------------------
alter table public.catalog        enable row level security;
alter table public.profiles       enable row level security;
alter table public.owned_items    enable row level security;
alter table public.equipped_items enable row level security;
alter table public.gem_ledger     enable row level security;

drop policy if exists catalog_read on public.catalog;
create policy catalog_read on public.catalog
  for select to anon, authenticated using (active);

drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists owned_read_own on public.owned_items;
create policy owned_read_own on public.owned_items
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists equipped_read_own on public.equipped_items;
create policy equipped_read_own on public.equipped_items
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists ledger_read_own on public.gem_ledger;
create policy ledger_read_own on public.gem_ledger
  for select to authenticated using (user_id = (select auth.uid()));

-- Explicit grants (new Supabase projects do not auto-grant on public tables).
revoke all on public.catalog, public.profiles, public.owned_items, public.equipped_items, public.gem_ledger
  from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.catalog to anon, authenticated;
grant select on public.profiles, public.owned_items, public.equipped_items, public.gem_ledger to authenticated;

-- ---------------------------------------------------------------------
-- Private helpers
-- ---------------------------------------------------------------------

-- Sentinel day for one-time credits (welcome, total-day bonuses).
-- Mirrors ONCE_DAY in src/economy/rules.ts.
create or replace function amar_private.once_day()
returns date language sql immutable set search_path = '' as $$
  select date '1970-01-01'
$$;

-- Economy day: Asia/Ulaanbaatar local time, 04:00 boundary.
create or replace function amar_private.econ_day(ts timestamptz default now())
returns date language sql stable set search_path = '' as $$
  select ((ts at time zone 'Asia/Ulaanbaatar') - interval '4 hours')::date
$$;

create or replace function amar_private.require_uid()
returns uuid language plpgsql stable set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  return uid;
end;
$$;

-- Serialize gem-changing calls per user (prevents double spend races).
create or replace function amar_private.lock_user(uid uuid)
returns void language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('amar_gems:' || uid::text, 0))
$$;

create or replace function amar_private.balance(uid uuid)
returns integer language sql stable set search_path = '' as $$
  select coalesce(sum(l.amount), 0)::integer from public.gem_ledger l where l.user_id = uid
$$;

create or replace function amar_private.test_mode()
returns boolean language sql stable set search_path = '' as $$
  select coalesce((select c.value = 'true'::jsonb from amar_private.app_config c where c.key = 'test_mode'), false)
$$;

-- Display-name rules. Mirrors src/avatar/name.ts (length + charset).
-- Crisis-word and profanity checks run on the device BEFORE any network
-- call; a flagged name is never sent here.
create or replace function amar_private.valid_name(n text)
returns boolean language sql immutable set search_path = '' as $$
  select n is not null
    and n = btrim(n)
    and char_length(n) between 2 and 16
    and n ~ '^[A-Za-zА-Яа-яЁёӨөҮү0-9 _-]+$'
    and n !~ '  '
    and char_length(regexp_replace(n, '[^0-9]', '', 'g')) < 6
$$;

-- Avatar config: exactly these 8 keys with known values. Extra keys (e.g.
-- weight/height) are rejected. Mirrors src/avatar/types.ts + parseAvatarConfig.
create or replace function amar_private.valid_avatar(a jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select a is not null
    and jsonb_typeof(a) = 'object'
    and pg_column_size(a) < 1024
    and (select count(*) from jsonb_object_keys(a)) = 8
    and a -> 'version' = '1'::jsonb
    and a ->> 'gender'    in ('male', 'female')
    and a ->> 'age'       in ('young', 'adult', 'mature')
    and a ->> 'body'      in ('slim', 'medium', 'broad')
    and a ->> 'skin'      in ('skin1', 'skin2', 'skin3', 'skin4', 'skin5', 'skin6')
    and a ->> 'hairStyle' in ('hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6', 'hair7', 'hair8')
    and a ->> 'hairColor' in ('black', 'darkBrown', 'brown', 'auburn', 'gray')
    and a ->> 'eyes'      in ('dark', 'brown', 'hazel')
$$;

-- Full client state, returned by every RPC.
create or replace function amar_private.state(uid uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'display_name',    (select p.display_name  from public.profiles p where p.user_id = uid),
    'avatar_config',   (select p.avatar_config from public.profiles p where p.user_id = uid),
    'balance',         amar_private.balance(uid),
    'owned',           coalesce((select jsonb_agg(o.item_id order by o.acquired_at) from public.owned_items o where o.user_id = uid), '[]'::jsonb),
    'equipped',        coalesce((select jsonb_object_agg(e.slot, e.item_id) from public.equipped_items e where e.user_id = uid), '{}'::jsonb),
    'welcome_claimed', exists (select 1 from public.gem_ledger l where l.user_id = uid and l.kind = 'welcome'),
    'total_days',      (select count(distinct l.day) from public.gem_ledger l where l.user_id = uid and l.kind = 'step')
  )
$$;

-- Insert one ledger credit if not already present. Returns the gain as
-- jsonb ({kind, ref, amount}) or null when it already existed.
create or replace function amar_private.credit(uid uuid, p_kind text, p_ref text, p_day date, p_amount integer)
returns jsonb language plpgsql volatile set search_path = '' as $$
declare
  inserted integer;
begin
  insert into public.gem_ledger (user_id, kind, ref, day, amount)
  values (uid, p_kind, p_ref, p_day, p_amount)
  on conflict on constraint gem_ledger_once do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return null;
  end if;
  return jsonb_build_object('kind', p_kind, 'ref', p_ref, 'amount', p_amount);
end;
$$;

create or replace function amar_private.ok(uid uuid, gained jsonb default '[]'::jsonb)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('ok', true, 'gained', gained, 'state', amar_private.state(uid))
$$;

create or replace function amar_private.fail(code text)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'error', code)
$$;

revoke all on all functions in schema amar_private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Public RPCs (called with supabase.rpc). All SECURITY DEFINER with an
-- empty search_path; every name is schema-qualified.
-- ---------------------------------------------------------------------

-- my_state(): current user's avatar, balance, owned and equipped items.
create or replace function public.my_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  return amar_private.ok(amar_private.require_uid());
end;
$$;

-- save_profile(name, avatar_config): create or update the avatar.
-- Name must already have passed the on-device crisis/profanity checks.
create or replace function public.save_profile(name text, avatar_config jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := amar_private.require_uid();
begin
  if not amar_private.valid_name(save_profile.name) or not amar_private.valid_avatar(save_profile.avatar_config) then
    return amar_private.fail('invalid');
  end if;
  insert into public.profiles as p (user_id, display_name, avatar_config)
  values (uid, save_profile.name, save_profile.avatar_config)
  on conflict on constraint profiles_pkey do update
    set display_name = excluded.display_name,
        avatar_config = excluded.avatar_config,
        updated_at = now();
  return amar_private.ok(uid);
end;
$$;

-- claim_welcome(): +120 once per account.
create or replace function public.claim_welcome()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := amar_private.require_uid();
  g jsonb;
begin
  perform amar_private.lock_user(uid);
  g := amar_private.credit(uid, 'welcome', 'welcome', amar_private.once_day(), 120);
  return amar_private.ok(uid, case when g is null then '[]'::jsonb else jsonb_build_array(g) end);
end;
$$;

-- claim_step(step): the client sends ONLY the step number (1 mood,
-- 2 exercise, 3 journal) - never content. +10 per step per day, +10 when
-- all three are done that day, one-time bonuses at 3/7/14 total active days.
create or replace function public.claim_step(step integer)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid      uuid := amar_private.require_uid();
  d        date := amar_private.econ_day();
  gained   jsonb := '[]'::jsonb;
  g        jsonb;
  today_n  integer;
  total_n  integer;
  m        record;
begin
  if claim_step.step is null or claim_step.step not between 1 and 3 then
    return amar_private.fail('invalid');
  end if;
  perform amar_private.lock_user(uid);

  g := amar_private.credit(uid, 'step', 'step_' || claim_step.step::text, d, 10);
  if g is null then
    return amar_private.ok(uid, gained);  -- already claimed today
  end if;
  gained := gained || jsonb_build_array(g);

  select count(distinct l.ref) into today_n
    from public.gem_ledger l
   where l.user_id = uid and l.kind = 'step' and l.day = d;

  if today_n = 3 then
    g := amar_private.credit(uid, 'all_steps', 'bonus_all3', d, 10);
    if g is not null then gained := gained || jsonb_build_array(g); end if;
  end if;

  -- First step of the day = a new active day: award any reached,
  -- not-yet-awarded total-day bonus (each once ever).
  if today_n = 1 then
    select count(distinct l.day) into total_n
      from public.gem_ledger l
     where l.user_id = uid and l.kind = 'step';
    for m in select * from (values (3, 30), (7, 70), (14, 100)) as t(days, gems) loop
      if total_n >= m.days then
        g := amar_private.credit(uid, 'total_days', 'total_' || m.days::text, amar_private.once_day(), m.gems);
        if g is not null then gained := gained || jsonb_build_array(g); end if;
      end if;
    end loop;
  end if;

  return amar_private.ok(uid, gained);
end;
$$;

-- buy_item(item_id): the only debit. Free items are added without a ledger row.
create or replace function public.buy_item(item_id text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid  uuid := amar_private.require_uid();
  it   public.catalog%rowtype;
begin
  perform amar_private.lock_user(uid);
  select c.* into it from public.catalog c where c.id = buy_item.item_id and c.active;
  if not found then
    return amar_private.fail('not_found');
  end if;
  if exists (select 1 from public.owned_items o where o.user_id = uid and o.item_id = it.id) then
    return amar_private.fail('owned');
  end if;
  if not it.free then
    if amar_private.balance(uid) < it.price then
      return amar_private.fail('insufficient');
    end if;
    insert into public.gem_ledger (user_id, kind, ref, day, amount)
    values (uid, 'purchase', it.id, amar_private.econ_day(), -it.price);
  end if;
  insert into public.owned_items (user_id, item_id) values (uid, it.id);
  return amar_private.ok(uid);
end;
$$;

-- equip(slot, item_id): item_id null = take off. A deel replaces top and
-- bottom; a top or bottom replaces the deel. Free items need no purchase.
create or replace function public.equip(slot text, item_id text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid  uuid := amar_private.require_uid();
  s    text := equip.slot;
  it   public.catalog%rowtype;
begin
  if s is null or s not in ('deel', 'top', 'bottom', 'shoes') then
    return amar_private.fail('invalid');
  end if;
  if equip.item_id is null then
    delete from public.equipped_items e where e.user_id = uid and e.slot = s;
    return amar_private.ok(uid);
  end if;
  select c.* into it from public.catalog c where c.id = equip.item_id and c.active;
  if not found then
    return amar_private.fail('not_found');
  end if;
  if it.category <> s then
    return amar_private.fail('wrong_slot');
  end if;
  if not it.free and not exists (select 1 from public.owned_items o where o.user_id = uid and o.item_id = it.id) then
    return amar_private.fail('not_owned');
  end if;
  insert into public.equipped_items as e (user_id, slot, item_id)
  values (uid, s, it.id)
  on conflict on constraint equipped_items_pkey do update set item_id = excluded.item_id;
  if s = 'deel' then
    delete from public.equipped_items e where e.user_id = uid and e.slot in ('top', 'bottom');
  elsif s in ('top', 'bottom') then
    delete from public.equipped_items e where e.user_id = uid and e.slot = 'deel';
  end if;
  return amar_private.ok(uid);
end;
$$;

-- dev_grant(): TEST ONLY. +200 once per day, recorded as kind 'test_grant'.
-- Works only while amar_private.app_config.test_mode = true.
create or replace function public.dev_grant()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := amar_private.require_uid();
  g   jsonb;
begin
  if not amar_private.test_mode() then
    return amar_private.fail('disabled');
  end if;
  perform amar_private.lock_user(uid);
  g := amar_private.credit(uid, 'test_grant', 'test_grant', amar_private.econ_day(), 200);
  return amar_private.ok(uid, case when g is null then '[]'::jsonb else jsonb_build_array(g) end);
end;
$$;

-- delete_my_account(): deletes every row of the caller and the auth.users
-- row itself (sessions/identities cascade). Irreversible.
create or replace function public.delete_my_account()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := amar_private.require_uid();
begin
  delete from public.gem_ledger     l where l.user_id = uid;
  delete from public.equipped_items e where e.user_id = uid;
  delete from public.owned_items    o where o.user_id = uid;
  delete from public.profiles       p where p.user_id = uid;
  delete from auth.users            u where u.id = uid;
  return jsonb_build_object('ok', true);
end;
$$;

-- Execute rights: signed-in users only. anon/public get nothing.
revoke all on function public.my_state()                from public, anon;
revoke all on function public.save_profile(text, jsonb) from public, anon;
revoke all on function public.claim_welcome()           from public, anon;
revoke all on function public.claim_step(integer)       from public, anon;
revoke all on function public.buy_item(text)            from public, anon;
revoke all on function public.equip(text, text)         from public, anon;
revoke all on function public.dev_grant()               from public, anon;
revoke all on function public.delete_my_account()       from public, anon;

grant execute on function public.my_state()                to authenticated;
grant execute on function public.save_profile(text, jsonb) to authenticated;
grant execute on function public.claim_welcome()           to authenticated;
grant execute on function public.claim_step(integer)       to authenticated;
grant execute on function public.buy_item(text)            to authenticated;
grant execute on function public.equip(text, text)         to authenticated;
grant execute on function public.dev_grant()               to authenticated;
grant execute on function public.delete_my_account()       to authenticated;

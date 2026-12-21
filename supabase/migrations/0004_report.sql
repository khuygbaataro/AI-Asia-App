-- =====================================================================
-- Amar - 0004_report.sql
-- Report tab of the admin panel: daily usage totals and survey summaries.
--
-- HOW TO RUN: after 0003_admin.sql. Supabase Dashboard -> SQL Editor ->
-- New query -> paste this whole file -> Run. Safe to re-run.
-- Agents never run this against a server.
--
-- PRIVACY:
--  * usage_daily holds one number per day and metric. No user, device, IP,
--    session or time of day is stored, so a count cannot be traced back.
--  * The app never sends WHICH mood was picked or any test answer or score,
--    only that one more mood / exercise / test was completed.
--  * surveys holds counts per answer option, refreshed once a day, only from
--    5 responses on. Single responses, personal codes, free text and answer
--    times stay in the Google Form (src/admin/formScript.ts).
--  * Supabase keeps request IPs in its own short-lived API logs, as for every
--    request (also when the app loads content). This file stores none.
-- =====================================================================

create table if not exists amar_private.usage_daily (
  day     date   not null,
  metric  text   not null check (metric in ('people', 'active', 'opens', 'seconds', 'moods', 'exercises', 'tests')),
  n       bigint not null default 0 check (n >= 0),
  primary key (day, metric)
);

create table if not exists amar_private.surveys (
  id          uuid primary key default gen_random_uuid(),
  token_hash  text not null unique,
  doc         jsonb,
  created_by  text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

alter table amar_private.usage_daily enable row level security;
alter table amar_private.surveys     enable row level security;
revoke all on amar_private.usage_daily, amar_private.surveys from public, anon, authenticated;

create or replace function amar_private.token_hash(p_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

-- ---------------------------------------------------------------------
-- Usage. Callable by everyone: it can only add small numbers to today.
-- ---------------------------------------------------------------------
create or replace function public.usage_add(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
  r     record;
  v     bigint;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    return;
  end if;
  -- Fixed order, so two calls never wait for each other's rows.
  for r in
    select * from (values ('people', 1), ('active', 1), ('opens', 20), ('seconds', 14400),
                          ('moods', 30), ('exercises', 30), ('tests', 30)) as x(metric, cap)
    order by metric
  loop
    if jsonb_typeof(p -> r.metric) is distinct from 'number' then
      continue;
    end if;
    v := least(r.cap, greatest(0, floor((p ->> r.metric)::numeric)))::bigint;
    if v > 0 then
      insert into amar_private.usage_daily as d (day, metric, n) values (today, r.metric, v)
      on conflict (day, metric) do update set n = d.n + excluded.n;
    end if;
  end loop;
end $$;

create or replace function public.admin_usage()
returns table (day date, metric text, n bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform amar_private.require_admin();
  return query
    select d.day, d.metric, d.n from amar_private.usage_daily d
    where d.day > current_date - 140 -- 140 days x 7 metrics fits the 1000-row API limit
    order by d.day, d.metric;
end $$;

-- ---------------------------------------------------------------------
-- Surveys. The Google Form's script sends totals with a one-purpose token:
-- the token can only replace the summary of its own survey.
-- ---------------------------------------------------------------------
create or replace function public.survey_push(p_token text, p_doc jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_doc is null or jsonb_typeof(p_doc) <> 'object' or jsonb_typeof(p_doc -> 'questions') is distinct from 'array' then
    raise exception 'bad_doc';
  end if;
  if octet_length(p_doc::text) > 200000 then
    raise exception 'too_large';
  end if;
  update amar_private.surveys s set doc = p_doc, updated_at = now()
  where s.token_hash = amar_private.token_hash(p_token);
  if not found then
    raise exception 'bad_token';
  end if;
end $$;

create or replace function public.admin_surveys()
returns table (id uuid, doc jsonb, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform amar_private.require_admin();
  return query select s.id, s.doc, s.created_at, s.updated_at from amar_private.surveys s order by s.created_at;
end $$;

-- Returns the token once; only its hash is stored.
create or replace function public.admin_survey_new()
returns text language plpgsql security definer set search_path = '' as $$
declare
  tok text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform amar_private.require_admin(true);
  if (select count(*) from amar_private.surveys) >= 20 then
    raise exception 'too_many';
  end if;
  insert into amar_private.surveys (token_hash, created_by)
  values (amar_private.token_hash(tok), amar_private.google_email());
  return tok;
end $$;

create or replace function public.admin_survey_remove(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform amar_private.require_admin(true);
  delete from amar_private.surveys s where s.id = p_id;
end $$;

-- ---------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------
revoke all on function
  amar_private.token_hash(text), public.usage_add(jsonb), public.admin_usage(), public.survey_push(text, jsonb),
  public.admin_surveys(), public.admin_survey_new(), public.admin_survey_remove(uuid)
  from public, anon, authenticated;

grant execute on function public.usage_add(jsonb), public.survey_push(text, jsonb) to anon, authenticated;
grant execute on function public.admin_usage(), public.admin_surveys(), public.admin_survey_new(), public.admin_survey_remove(uuid)
  to authenticated;

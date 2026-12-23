-- =====================================================================
-- Amar - 0005_chatbot.sql
-- Lets the admin panel publish the Messenger chatbot settings
-- (new content section: 'chatbot').
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query -> paste this
-- whole file -> Run. Needs 0003_admin.sql first. Agents never run this
-- against a server.
--
-- PRIVACY: content_live is readable by everyone. The chatbot section holds
-- only texts the bot says anyway. Never put tokens or user data in it.
--
-- The file is safe to re-run.
-- =====================================================================

begin;

alter table public.content_live drop constraint if exists content_live_section_check;
alter table public.content_live add constraint content_live_section_check
  check (section in ('library', 'tests', 'organizations', 'texts', 'chatbot'));

-- Same as 0003, only the list of sections is longer.
create or replace function public.admin_publish(p_section text, p_doc jsonb, p_base integer, p_note text default '')
returns integer language plpgsql security definer set search_path = '' as $$
declare
  cur  integer;
  nxt  integer;
  body jsonb := nullif(p_doc, 'null'::jsonb);
begin
  perform amar_private.require_admin();
  if p_section is null or p_section not in ('library', 'tests', 'organizations', 'texts', 'chatbot') then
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

revoke all on function public.admin_publish(text, jsonb, integer, text) from public, anon, authenticated;
grant execute on function public.admin_publish(text, jsonb, integer, text) to authenticated;

commit;

-- The hunt chat, two more things (owner, 25 Dec 2026: "Allow me to post as an admin. It will show loota and not the name
-- of the hunter, also, how users to create poll"):
-- 1. An admin's posts and polls always show as "Loota" (official), never the admin's hunter name (owner, 25 Dec 2026: "I
--    have been commenting as fenzy. change it to Loota"): no 30-second wait and no word filter (it's the owner).
-- 2. Any hunter can start a poll: a question and 2 to 4 answers, checked by the same filter and sharing the same
--    30-second gap as messages. Open for 10 minutes, one open poll per hunter; one vote per hunter per poll, final.
set lock_timeout = '8s';

alter table public.hunt_chat add column if not exists kind text not null default 'msg';
alter table public.hunt_chat add column if not exists options jsonb;
alter table public.hunt_chat add column if not exists official boolean not null default false;
alter table public.hunt_chat drop constraint if exists hunt_chat_kind_check;
alter table public.hunt_chat add constraint hunt_chat_kind_check check (kind in ('msg', 'poll'));

create table if not exists public.hunt_chat_votes (
  chat_id bigint not null references public.hunt_chat (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  choice smallint not null check (choice between 0 and 3),
  at timestamptz not null default now(),
  primary key (chat_id, user_id)
);
alter table public.hunt_chat_votes enable row level security;

create or replace function public.chat_poll_minutes()
 returns integer
 language sql
 immutable
 set search_path to ''
as $function$ select 10 $function$;

-- Messages: an admin may post as Loota
drop function if exists public.chat_post(text, text);
create or replace function public.chat_post(p_mood text, p_body text, p_official boolean default false)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
  body text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  last_at timestamptz;
  why text;
  name text;
  admin boolean;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  hunt := public.live_hunt_of(uid);
  if hunt is null then
    return jsonb_build_object('ok', false, 'reason', 'no_hunt');
  end if;
  if p_mood is null or p_mood not in ('joy', 'rant', 'vex', 'lol', 'shock') then
    return jsonb_build_object('ok', false, 'reason', 'mood');
  end if;
  if char_length(body) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;
  if char_length(body) > 80 then
    return jsonb_build_object('ok', false, 'reason', 'long');
  end if;
  select username, coalesce(is_admin, false) into name, admin from public.profiles where id = uid;
  if coalesce(p_official, false) or admin then
    if not admin then
      return jsonb_build_object('ok', false, 'reason', 'admin');
    end if;
    insert into public.hunt_chat (hunt_id, user_id, username, mood, body, official) values (hunt, uid, 'Loota', p_mood, body, true);
    return jsonb_build_object('ok', true);
  end if;
  select max(c.at) into last_at from public.hunt_chat c where c.user_id = uid and not c.official;
  if last_at > now() - interval '30 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'wait', 'seconds', ceil(extract(epoch from last_at + interval '30 seconds' - now())));
  end if;
  why := public.chat_refused(hunt, body);
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  insert into public.hunt_chat (hunt_id, user_id, username, mood, body) values (hunt, uid, coalesce(name, 'Hunter'), p_mood, body);
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.chat_post(text, text, boolean) from public, anon;
grant execute on function public.chat_post(text, text, boolean) to authenticated;

-- Polls
create or replace function public.chat_poll(p_mood text, p_question text, p_options text[], p_official boolean default false)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
  q text := btrim(regexp_replace(coalesce(p_question, ''), '\s+', ' ', 'g'));
  opts text[] := '{}';
  o text;
  last_at timestamptz;
  why text;
  name text;
  admin boolean;
  official boolean := coalesce(p_official, false);
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  hunt := public.live_hunt_of(uid);
  if hunt is null then
    return jsonb_build_object('ok', false, 'reason', 'no_hunt');
  end if;
  if p_mood is null or p_mood not in ('joy', 'rant', 'vex', 'lol', 'shock') then
    return jsonb_build_object('ok', false, 'reason', 'mood');
  end if;
  if char_length(q) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;
  if char_length(q) > 80 then
    return jsonb_build_object('ok', false, 'reason', 'long');
  end if;
  foreach o in array coalesce(p_options, '{}') loop
    o := btrim(regexp_replace(coalesce(o, ''), '\s+', ' ', 'g'));
    if char_length(o) > 30 then
      return jsonb_build_object('ok', false, 'reason', 'option_long');
    end if;
    if char_length(o) > 0 then
      if lower(o) = any (select lower(x) from unnest(opts) x) then
        return jsonb_build_object('ok', false, 'reason', 'option_same');
      end if;
      opts := opts || o;
    end if;
  end loop;
  if cardinality(opts) < 2 or cardinality(opts) > 4 then
    return jsonb_build_object('ok', false, 'reason', 'options');
  end if;
  select username, coalesce(is_admin, false) into name, admin from public.profiles where id = uid;
  official := official or admin;
  if official and not admin then
    return jsonb_build_object('ok', false, 'reason', 'admin');
  end if;
  if not official then
    select max(c.at) into last_at from public.hunt_chat c where c.user_id = uid and not c.official;
    if last_at > now() - interval '30 seconds' then
      return jsonb_build_object('ok', false, 'reason', 'wait', 'seconds', ceil(extract(epoch from last_at + interval '30 seconds' - now())));
    end if;
    if exists (select 1 from public.hunt_chat c where c.user_id = uid and c.kind = 'poll' and not c.official and not c.hidden
                and c.at > now() - make_interval(mins => public.chat_poll_minutes())) then
      return jsonb_build_object('ok', false, 'reason', 'poll_open');
    end if;
    why := public.chat_refused(hunt, q);
    if why is null then
      foreach o in array opts loop
        why := public.chat_refused(hunt, o);
        exit when why is not null;
      end loop;
    end if;
    if why is not null then
      return jsonb_build_object('ok', false, 'reason', why);
    end if;
  end if;
  insert into public.hunt_chat (hunt_id, user_id, username, mood, body, kind, options, official)
  values (hunt, uid, case when official then 'Loota' else coalesce(name, 'Hunter') end, p_mood, q, 'poll', to_jsonb(opts), official);
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.chat_poll(text, text, text[], boolean) from public, anon;
grant execute on function public.chat_poll(text, text, text[], boolean) to authenticated;

create or replace function public.chat_vote(p_id bigint, p_choice integer)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
  c public.hunt_chat%rowtype;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  hunt := public.live_hunt_of(uid);
  select * into c from public.hunt_chat where id = p_id;
  if c.id is null or c.kind <> 'poll' or c.hidden or hunt is distinct from c.hunt_id then
    return jsonb_build_object('ok', false, 'reason', 'no_poll');
  end if;
  if c.at < now() - make_interval(mins => public.chat_poll_minutes()) then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  if p_choice is null or p_choice < 0 or p_choice >= jsonb_array_length(c.options) then
    return jsonb_build_object('ok', false, 'reason', 'choice');
  end if;
  insert into public.hunt_chat_votes (chat_id, user_id, choice) values (p_id, uid, p_choice) on conflict do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'voted');
  end if;
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.chat_vote(bigint, integer) from public, anon;
grant execute on function public.chat_vote(bigint, integer) to authenticated;

-- The feed: polls carry their answers, the count for each, the reader's own vote and when they close
create or replace function public.chat_feed()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
begin
  if uid is null then
    return null;
  end if;
  hunt := public.live_hunt_of(uid);
  if hunt is null then
    return null;
  end if;
  return jsonb_build_object('admin', coalesce((select is_admin from public.profiles where id = uid), false),
    'messages', coalesce((
      select jsonb_agg(
               jsonb_build_object('id', m.id, 'name', m.username, 'mood', m.mood, 'text', m.body, 'at', m.at, 'mine', m.user_id = uid,
                                  'official', m.official, 'kind', m.kind)
               || case when m.kind = 'poll' then jsonb_build_object(
                    'options', m.options,
                    'votes', (select jsonb_agg((select count(*) from public.hunt_chat_votes v where v.chat_id = m.id and v.choice = i) order by i)
                                from generate_series(0, jsonb_array_length(m.options) - 1) i),
                    'my', (select v.choice from public.hunt_chat_votes v where v.chat_id = m.id and v.user_id = uid),
                    'closes', m.at + make_interval(mins => public.chat_poll_minutes()))
                  else '{}'::jsonb end
               order by m.id)
        from (select * from public.hunt_chat c
               where c.hunt_id = hunt and not c.hidden and c.at > now() - interval '3 hours'
               order by c.id desc limit 30) m), '[]'::jsonb));
end;
$function$;
revoke all on function public.chat_feed() from public, anon;
grant execute on function public.chat_feed() to authenticated;

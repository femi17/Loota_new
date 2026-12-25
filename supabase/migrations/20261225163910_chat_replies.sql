-- Replies (owner, 25 Dec 2026: "There should be an option of reply in the thread so the convo, is organised"): a hunter
-- replies to a message or poll and the reply sits under it. One level only: a reply to a reply goes under the same
-- message. Same 80 characters, filter and 30-second gap as any message. The feed lists the last 30 messages, each with
-- its replies (the newest 20).
set lock_timeout = '8s';

alter table public.hunt_chat add column if not exists reply_to bigint references public.hunt_chat (id) on delete cascade;
create index if not exists hunt_chat_replies on public.hunt_chat (reply_to, id) where reply_to is not null;

drop function if exists public.chat_post(text, text, boolean);
create or replace function public.chat_post(p_mood text, p_body text, p_official boolean default false, p_reply_to bigint default null)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
  body text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  last_at timestamptz;
  why text;
  name text;
  admin boolean;
  parent bigint;
  t public.hunt_chat%rowtype;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  hunt := public.live_hunt_of(uid);
  if hunt is null then return jsonb_build_object('ok', false, 'reason', 'no_hunt'); end if;
  if p_mood is null or p_mood not in ('joy', 'rant', 'vex', 'lol', 'shock') then return jsonb_build_object('ok', false, 'reason', 'mood'); end if;
  if char_length(body) = 0 then return jsonb_build_object('ok', false, 'reason', 'empty'); end if;
  if char_length(body) > 80 then return jsonb_build_object('ok', false, 'reason', 'long'); end if;
  if p_reply_to is not null then
    select * into t from public.hunt_chat where id = p_reply_to;
    if t.id is null or t.hidden or t.hunt_id is distinct from hunt then return jsonb_build_object('ok', false, 'reason', 'no_reply'); end if;
    parent := coalesce(t.reply_to, t.id);
  end if;
  select username, coalesce(is_admin, false) into name, admin from public.profiles where id = uid;
  if coalesce(p_official, false) or admin then
    if not admin then return jsonb_build_object('ok', false, 'reason', 'admin'); end if;
    insert into public.hunt_chat (hunt_id, user_id, username, mood, body, official, reply_to) values (hunt, uid, 'Loota', p_mood, body, true, parent);
    return jsonb_build_object('ok', true);
  end if;
  select max(c.at) into last_at from public.hunt_chat c where c.user_id = uid and not c.official;
  if last_at > now() - interval '30 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'wait', 'seconds', ceil(extract(epoch from last_at + interval '30 seconds' - now())));
  end if;
  why := public.chat_refused(hunt, body);
  if why is not null then return jsonb_build_object('ok', false, 'reason', why); end if;
  insert into public.hunt_chat (hunt_id, user_id, username, mood, body, reply_to) values (hunt, uid, coalesce(name, 'Hunter'), p_mood, body, parent);
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.chat_post(text, text, boolean, bigint) from public, anon;
grant execute on function public.chat_post(text, text, boolean, bigint) to authenticated;

create or replace function public.chat_feed()
 returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
  ends timestamptz;
begin
  if uid is null then return null; end if;
  hunt := public.live_hunt_of(uid);
  if hunt is null then return null; end if;
  select h.ends_at into ends from public.hunts h where h.id = hunt;
  return jsonb_build_object(
    'admin', coalesce((select is_admin from public.profiles where id = uid), false),
    'messages', coalesce((
      select jsonb_agg(public.chat_item(m, uid, ends) || jsonb_build_object(
               'replies', coalesce((
                 select jsonb_agg(public.chat_item(r, uid, ends) order by r.id)
                   from (select * from public.hunt_chat x where x.reply_to = m.id and not x.hidden order by x.id desc limit 20) r), '[]'::jsonb),
               'reply_count', (select count(*) from public.hunt_chat x where x.reply_to = m.id and not x.hidden))
             order by m.id)
        from (select * from public.hunt_chat c
               where c.hunt_id = hunt and c.reply_to is null and not c.hidden and c.at > now() - interval '3 hours'
               order by c.id desc limit 30) m), '[]'::jsonb),
    'pinned', (select public.chat_item(p, uid, ends) from public.hunt_chat p
                where p.hunt_id = hunt and p.pinned_at is not null and not p.hidden
                order by p.pinned_at desc limit 1));
end;
$function$;
revoke all on function public.chat_feed() from public, anon;
grant execute on function public.chat_feed() to authenticated;

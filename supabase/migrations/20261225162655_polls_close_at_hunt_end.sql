-- Polls stay open until the hunt ends (owner, 25 Dec 2026: "vote close when the hunt ends"), not 10 minutes.
-- A hunter can still start one poll every 10 minutes (chat_poll's poll_open check stays as the gap between polls).
set lock_timeout = '8s';

create or replace function public.chat_vote(p_id bigint, p_choice integer)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
  c public.hunt_chat%rowtype;
  ends timestamptz;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  hunt := public.live_hunt_of(uid);
  select * into c from public.hunt_chat where id = p_id;
  if c.id is null or c.kind <> 'poll' or c.hidden or hunt is distinct from c.hunt_id then return jsonb_build_object('ok', false, 'reason', 'no_poll'); end if;
  select h.ends_at into ends from public.hunts h where h.id = c.hunt_id;
  if now() >= ends then return jsonb_build_object('ok', false, 'reason', 'closed'); end if;
  if p_choice is null or p_choice < 0 or p_choice >= jsonb_array_length(c.options) then return jsonb_build_object('ok', false, 'reason', 'choice'); end if;
  insert into public.hunt_chat_votes (chat_id, user_id, choice) values (p_id, uid, p_choice) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'reason', 'voted'); end if;
  return jsonb_build_object('ok', true);
end;
$function$;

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
                    'closes', ends)
                  else '{}'::jsonb end
               order by m.id)
        from (select * from public.hunt_chat c
               where c.hunt_id = hunt and not c.hidden and c.at > now() - interval '3 hours'
               order by c.id desc limit 30) m), '[]'::jsonb));
end;
$function$;

-- Pinning (owner, 25 Dec 2026: "Lets have it so we can I can pin an poll or chat. also pin this poll so user do not miss
-- it"): an admin pins one message or poll to the top of the hunt's chat; pinning another replaces it. The feed returns it
-- as `pinned`, even once it has scrolled out of the last 30.
set lock_timeout = '8s';

alter table public.hunt_chat add column if not exists pinned_at timestamptz;
create index if not exists hunt_chat_pinned on public.hunt_chat (hunt_id) where pinned_at is not null;

create or replace function public.chat_pin(p_id bigint, p_pin boolean default true)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  c public.hunt_chat%rowtype;
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Admins only';
  end if;
  select * into c from public.hunt_chat where id = p_id;
  if c.id is null then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;
  update public.hunt_chat set pinned_at = null where hunt_id = c.hunt_id and pinned_at is not null;
  if coalesce(p_pin, true) then
    update public.hunt_chat set pinned_at = now(), hidden = false where id = p_id;
  end if;
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.chat_pin(bigint, boolean) from public, anon;
grant execute on function public.chat_pin(bigint, boolean) to authenticated;

-- One feed item (a message or a poll, with its counts and the reader's vote)
create or replace function public.chat_item(m public.hunt_chat, p_uid uuid, p_ends timestamptz)
 returns jsonb language sql stable security definer set search_path to ''
as $function$
  select jsonb_build_object('id', m.id, 'name', m.username, 'mood', m.mood, 'text', m.body, 'at', m.at, 'mine', m.user_id = p_uid,
                            'official', m.official, 'kind', m.kind, 'pinned', m.pinned_at is not null)
         || case when m.kind = 'poll' then jsonb_build_object(
              'options', m.options,
              'votes', (select jsonb_agg((select count(*) from public.hunt_chat_votes v where v.chat_id = m.id and v.choice = i) order by i)
                          from generate_series(0, jsonb_array_length(m.options) - 1) i),
              'my', (select v.choice from public.hunt_chat_votes v where v.chat_id = m.id and v.user_id = p_uid),
              'closes', p_ends)
            else '{}'::jsonb end
$function$;
revoke all on function public.chat_item(public.hunt_chat, uuid, timestamptz) from public, anon, authenticated;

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
      select jsonb_agg(public.chat_item(m, uid, ends) order by m.id)
        from (select * from public.hunt_chat c
               where c.hunt_id = hunt and not c.hidden and c.at > now() - interval '3 hours'
               order by c.id desc limit 30) m), '[]'::jsonb),
    'pinned', (select public.chat_item(p, uid, ends) from public.hunt_chat p
                where p.hunt_id = hunt and p.pinned_at is not null and not p.hidden
                order by p.pinned_at desc limit 1));
end;
$function$;

-- The lobby chat (owner, 26 Dec 2026: "create a chat in the lobby, there should be likes, replies etc"). Every signed-in
-- hunter can read it and post, in or out of a hunt. Like the hunt chat (hunt_chat) it is typed and checked here, on the
-- server: up to 200 characters, one post every 15 seconds, and no insults, swear words, phone numbers, emails, links or
-- key answers of any current hunt (chat_refused). Messages can be liked (a heart, once per hunter, tap again to take it
-- back) and replied to (one level: a reply to a reply goes under the same message). A hunter can remove their own
-- message; admins post as Loota, can hide any message, mute a hunter for a while, and pin one of Loota's posts.
-- Nothing is ever deleted here: removing, hiding and unliking are soft states.
set lock_timeout = '8s';

create table if not exists public.lobby_chat (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  username text not null,
  body text not null check (char_length(body) between 1 and 200),
  at timestamptz not null default now(),
  reply_to bigint references public.lobby_chat (id) on delete cascade,
  official boolean not null default false,
  hidden boolean not null default false,  -- by an admin
  removed boolean not null default false, -- by the hunter who wrote it
  pinned_at timestamptz
);
alter table public.lobby_chat enable row level security;
create index if not exists lobby_chat_threads on public.lobby_chat (id desc) where reply_to is null;
create index if not exists lobby_chat_replies on public.lobby_chat (reply_to, id) where reply_to is not null;
create index if not exists lobby_chat_user on public.lobby_chat (user_id, at desc);
create index if not exists lobby_chat_pinned on public.lobby_chat (pinned_at desc) where pinned_at is not null;

create table if not exists public.lobby_chat_likes (
  chat_id bigint not null references public.lobby_chat (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  liked boolean not null default true,
  at timestamptz not null default now(),
  primary key (chat_id, user_id)
);
alter table public.lobby_chat_likes enable row level security;
create index if not exists lobby_chat_likes_on on public.lobby_chat_likes (chat_id) where liked;

create table if not exists public.lobby_chat_mutes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  until timestamptz not null,
  by uuid references auth.users (id) on delete set null,
  at timestamptz not null default now()
);
alter table public.lobby_chat_mutes enable row level security;

create or replace function public.lobby_chat_item(m public.lobby_chat, p_uid uuid)
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  select jsonb_build_object('id', m.id, 'name', m.username, 'text', m.body, 'at', m.at, 'mine', m.user_id = p_uid,
    'official', m.official, 'pinned', m.pinned_at is not null,
    'likes', (select count(*) from public.lobby_chat_likes l where l.chat_id = m.id and l.liked),
    'liked', exists (select 1 from public.lobby_chat_likes l where l.chat_id = m.id and l.user_id = p_uid and l.liked))
$function$;
revoke all on function public.lobby_chat_item(public.lobby_chat, uuid) from public, anon, authenticated;

-- The last 40 conversations of the past 7 days, oldest first, each with its newest 20 replies; and the pinned post.
create or replace function public.lobby_chat_feed()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return null;
  end if;
  return jsonb_build_object(
    'admin', coalesce((select is_admin from public.profiles where id = uid), false),
    'muted_until', (select u.until from public.lobby_chat_mutes u where u.user_id = uid and u.until > now()),
    'messages', coalesce((
      select jsonb_agg(public.lobby_chat_item(m, uid) || jsonb_build_object(
               'replies', coalesce((
                 select jsonb_agg(public.lobby_chat_item(r, uid) order by r.id)
                   from (select * from public.lobby_chat x
                          where x.reply_to = m.id and not x.hidden and not x.removed
                          order by x.id desc limit 20) r), '[]'::jsonb),
               'reply_count', (select count(*) from public.lobby_chat x where x.reply_to = m.id and not x.hidden and not x.removed))
             order by m.id)
        from (select * from public.lobby_chat c
               where c.reply_to is null and not c.hidden and not c.removed and c.at > now() - interval '7 days'
               order by c.id desc limit 40) m), '[]'::jsonb),
    'pinned', (select public.lobby_chat_item(p, uid) from public.lobby_chat p
                where p.pinned_at is not null and p.official and p.reply_to is null and not p.hidden and not p.removed
                order by p.pinned_at desc limit 1));
end;
$function$;
revoke all on function public.lobby_chat_feed() from public, anon;
grant execute on function public.lobby_chat_feed() to authenticated;

create or replace function public.lobby_chat_post(p_body text, p_reply_to bigint default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  body text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  last_at timestamptz;
  muted timestamptz;
  why text;
  h uuid;
  name text;
  admin boolean;
  parent bigint;
  t public.lobby_chat%rowtype;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if char_length(body) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;
  if char_length(body) > 200 then
    return jsonb_build_object('ok', false, 'reason', 'long');
  end if;
  if p_reply_to is not null then
    select * into t from public.lobby_chat where id = p_reply_to;
    if t.id is null or t.hidden or t.removed then
      return jsonb_build_object('ok', false, 'reason', 'no_reply');
    end if;
    parent := coalesce(t.reply_to, t.id);
  end if;
  select username, coalesce(is_admin, false) into name, admin from public.profiles where id = uid;
  if admin then
    insert into public.lobby_chat (user_id, username, body, official, reply_to) values (uid, 'Loota', body, true, parent);
    return jsonb_build_object('ok', true);
  end if;
  select u.until into muted from public.lobby_chat_mutes u where u.user_id = uid and u.until > now();
  if muted is not null then
    return jsonb_build_object('ok', false, 'reason', 'muted', 'until', muted);
  end if;
  select max(c.at) into last_at from public.lobby_chat c where c.user_id = uid;
  if last_at > now() - interval '15 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'wait', 'seconds', ceil(extract(epoch from last_at + interval '15 seconds' - now())));
  end if;
  -- Insults, numbers, links, and the answers of any hunt that hasn't long ended
  why := public.chat_refused(null, body);
  if why is null then
    for h in select x.id from public.hunts x where x.ends_at > now() - interval '1 day' and x.story is not null loop
      why := public.chat_refused(h, body);
      exit when why is not null;
    end loop;
  end if;
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  insert into public.lobby_chat (user_id, username, body, reply_to) values (uid, coalesce(name, 'Hunter'), body, parent);
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.lobby_chat_post(text, bigint) from public, anon;
grant execute on function public.lobby_chat_post(text, bigint) to authenticated;

-- A heart: tap to like, tap again to take it back. Returns whether it's now liked and the count.
create or replace function public.lobby_chat_like(p_id bigint)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  now_liked boolean;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if not exists (select 1 from public.lobby_chat c where c.id = p_id and not c.hidden and not c.removed) then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;
  insert into public.lobby_chat_likes as l (chat_id, user_id) values (p_id, uid)
    on conflict (chat_id, user_id) do update set liked = not l.liked, at = now()
    returning l.liked into now_liked;
  return jsonb_build_object('ok', true, 'liked', now_liked,
    'likes', (select count(*) from public.lobby_chat_likes l where l.chat_id = p_id and l.liked));
end;
$function$;
revoke all on function public.lobby_chat_like(bigint) from public, anon;
grant execute on function public.lobby_chat_like(bigint) to authenticated;

-- A hunter takes back their own message (its replies go with it from the feed).
create or replace function public.lobby_chat_remove(p_id bigint)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  update public.lobby_chat set removed = true where id = p_id and user_id = auth.uid();
  return jsonb_build_object('ok', found);
end;
$function$;
revoke all on function public.lobby_chat_remove(bigint) from public, anon;
grant execute on function public.lobby_chat_remove(bigint) to authenticated;

create or replace function public.lobby_chat_hide(p_id bigint)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Admins only';
  end if;
  update public.lobby_chat set hidden = true where id = p_id;
  return jsonb_build_object('ok', found);
end;
$function$;
revoke all on function public.lobby_chat_hide(bigint) from public, anon;
grant execute on function public.lobby_chat_hide(bigint) to authenticated;

-- Mute the writer of a message for some hours (24 by default; 0 lifts it). Their messages stay unless hidden too.
create or replace function public.lobby_chat_mute(p_id bigint, p_hours integer default 24)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  who uuid;
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Admins only';
  end if;
  select c.user_id into who from public.lobby_chat c where c.id = p_id and not c.official;
  if who is null then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;
  insert into public.lobby_chat_mutes as u (user_id, until, by)
    values (who, now() + make_interval(hours => greatest(0, least(coalesce(p_hours, 24), 24 * 30))), auth.uid())
    on conflict (user_id) do update set until = excluded.until, by = excluded.by, at = now();
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.lobby_chat_mute(bigint, integer) from public, anon;
grant execute on function public.lobby_chat_mute(bigint, integer) to authenticated;

-- Pin one of Loota's own posts to the top (pinning another takes the first off); unpin takes it off.
create or replace function public.lobby_chat_pin(p_id bigint, p_pin boolean default true)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  c public.lobby_chat%rowtype;
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Admins only';
  end if;
  select * into c from public.lobby_chat where id = p_id;
  if c.id is null then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;
  if coalesce(p_pin, true) and (not c.official or c.reply_to is not null) then
    return jsonb_build_object('ok', false, 'reason', 'not_loota');
  end if;
  if coalesce(p_pin, true) then
    -- One pin at a time: the one showing now comes off
    update public.lobby_chat set pinned_at = null
     where id = (select x.id from public.lobby_chat x where x.pinned_at is not null order by x.pinned_at desc limit 1);
  end if;
  update public.lobby_chat set pinned_at = case when coalesce(p_pin, true) then now() end where id = p_id;
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.lobby_chat_pin(bigint, boolean) from public, anon;
grant execute on function public.lobby_chat_pin(bigint, boolean) to authenticated;

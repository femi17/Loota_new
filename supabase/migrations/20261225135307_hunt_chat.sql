-- The hunt's chat (owner, 25 Dec 2026): a hunter taps 💬, picks a mood and says one short thing that every hunter in the
-- same hunt can read in a panel that slides in from the side (not over anyone's head). Typed, up to 80 characters, one
-- post every 30 seconds; insults, swear words, phone numbers, emails, links and key answers (spoilers) are refused here,
-- on the server, before anyone sees them. Admins can hide a message. Nothing here is shown on the broadcast.
-- (Already applied to the live database on 25 Dec 2026, 13:53 UTC; this file keeps the repo in step.)
set lock_timeout = '8s';

create table if not exists public.hunt_chat (
  id bigint generated always as identity primary key,
  hunt_id uuid not null references public.hunts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  username text not null,
  mood text not null check (mood in ('joy', 'rant', 'vex', 'lol', 'shock')),
  body text not null check (char_length(body) between 1 and 80),
  at timestamptz not null default now(),
  hidden boolean not null default false
);
alter table public.hunt_chat enable row level security;
create index if not exists hunt_chat_hunt on public.hunt_chat (hunt_id, id desc);
create index if not exists hunt_chat_user on public.hunt_chat (user_id, at desc);

create or replace function public.chat_norm(p text)
 returns text
 language sql
 immutable
 set search_path to ''
as $function$
  select ' ' || btrim(regexp_replace(regexp_replace(regexp_replace(translate(lower(coalesce(p, '')), '013457@$!|', 'oieastasii'),
           '[^a-z0-9]+', ' ', 'g'), '([a-z])\1+', '\1', 'g'), '\s+', ' ', 'g')) || ' '
$function$;

create or replace function public.chat_refused(p_hunt uuid, p_body text)
 returns text
 language plpgsql
 stable
 set search_path to ''
as $function$
declare
  t text := public.chat_norm(p_body);
  squashed text := regexp_replace(replace(public.chat_norm(p_body), ' ', ''), '([a-z])\1+', '\1', 'g');
  w text;
  term text;
begin
  if regexp_replace(p_body, '[\s\-\.\(\)\+/]', '', 'g') ~ '\d{7,}' then
    return 'phone';
  end if;
  if p_body ~ '@' then
    return 'contact';
  end if;
  if p_body ~* '(https?:|www\.|\.(com|ng|net|org|io|co|me|ly|link|xyz|app|gg)\M)' then
    return 'link';
  end if;
  foreach w in array array['fuck', 'fuk', 'fck', 'cunt', 'niga'] loop
    if strpos(squashed, w) > 0 then
      return 'rude';
    end if;
  end loop;
  foreach w in array array['bitch', 'bitches', 'whore', 'asshole', 'pussy', 'shit', 'bastard', 'dick',
                           'slut', 'cock', 'wanker', 'twat', 'idiot', 'stupid', 'moron', 'dumb', 'fool',
                           'mumu', 'ode', 'olodo', 'werey', 'oloshi', 'ashawo', 'yeye', 'mugu', 'ewu',
                           'agbaya', 'oponu', 'stfu', 'wtf', 'kys', 'piss', 'sex', 'porn', 'nude',
                           'naked', 'boobs', 'kill yourself', 'go and die', 'go die'] loop
    if strpos(t, public.chat_norm(w)) > 0 then
      return 'rude';
    end if;
  end loop;
  for term in
    select public.chat_norm(x)
      from public.hunts h,
           jsonb_array_elements(coalesce(h.story -> 'skeleton' -> 'keys', '[]'::jsonb)) k,
           lateral (select k -> 'answer' ->> 'name' as x
                    union all select k -> 'answer' ->> 'searchName'
                    union all select jsonb_array_elements_text(coalesce(k -> 'answer' -> 'aliases', '[]'::jsonb))) names
     where h.id = p_hunt and x is not null
  loop
    if char_length(btrim(term)) >= 5 and strpos(t, term) > 0 then
      return 'spoiler';
    end if;
  end loop;
  return null;
end;
$function$;
revoke all on function public.chat_refused(uuid, text) from public, anon, authenticated;
revoke all on function public.chat_norm(text) from public, anon;

create or replace function public.chat_post(p_mood text, p_body text)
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
  select max(c.at) into last_at from public.hunt_chat c where c.user_id = uid;
  if last_at > now() - interval '30 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'wait', 'seconds', ceil(extract(epoch from last_at + interval '30 seconds' - now())));
  end if;
  why := public.chat_refused(hunt, body);
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  select username into name from public.profiles where id = uid;
  insert into public.hunt_chat (hunt_id, user_id, username, mood, body) values (hunt, uid, coalesce(name, 'Hunter'), p_mood, body);
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.chat_post(text, text) from public, anon;
grant execute on function public.chat_post(text, text) to authenticated;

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
      select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.username, 'mood', m.mood, 'text', m.body, 'at', m.at, 'mine', m.user_id = uid) order by m.id)
        from (select * from public.hunt_chat c
               where c.hunt_id = hunt and not c.hidden and c.at > now() - interval '3 hours'
               order by c.id desc limit 30) m), '[]'::jsonb));
end;
$function$;
revoke all on function public.chat_feed() from public, anon;
grant execute on function public.chat_feed() to authenticated;

create or replace function public.chat_hide(p_id bigint)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Admins only';
  end if;
  update public.hunt_chat set hidden = true where id = p_id;
end;
$function$;
revoke all on function public.chat_hide(bigint) from public, anon;
grant execute on function public.chat_hide(bigint) to authenticated;

-- broadcast_chat(hunt) (admin only) was also added on 25 Dec 2026. The broadcast page doesn't call it: chat stays off
-- the stream.
create or replace function public.broadcast_chat(p_hunt uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'Owner only';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.username, 'mood', m.mood, 'text', m.body, 'at', m.at) order by m.id)
      from (select * from public.hunt_chat c
             where c.hunt_id = p_hunt and not c.hidden and c.at > now() - interval '10 minutes'
             order by c.id desc limit 6) m), '[]'::jsonb);
end;
$function$;
revoke all on function public.broadcast_chat(uuid) from public, anon;
grant execute on function public.broadcast_chat(uuid) to authenticated;

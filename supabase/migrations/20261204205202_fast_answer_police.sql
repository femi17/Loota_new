-- 4 Dec 2026 (owner: "What if a user… got all the keys, then… register another account… Because they have seen all the
-- key locations… each chapter in the story, you have to read and digest before picking a location. If the time spent is
-- less than 30 secs (or you determine the right time for an average user to get the location right), we can have the in
-- game police arrest them… and lock them up"; "option 3 [device and network notes] really works"):
--   * story hunts: naming the RIGHT place for a key faster than anyone could read its chapter (a fast skim, 5 words a
--     second, plus 15 s to type and pick it; never under 30 s; key 1 counts the opening chapter too) gets the hunter
--     arrested on the spot: 30 minutes in the cell, no bail; the guess stands, and the owner sees it on the Prizes page;
--   * story hunts: no searching for a key without naming its place first (else someone who knows the spots could skip
--     the answer and the clock);
--   * cheat_flags: what the owner reviews before paying (fast answers; shared devices and networks, from device_sightings).
set lock_timeout = '8s';

create table public.cheat_flags (
  id bigint generated always as identity primary key,
  hunt_id uuid not null references public.hunts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  key_n integer,
  kind text not null check (kind in ('fast_answer')),
  seconds numeric,
  needed numeric,
  detail jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
alter table public.cheat_flags enable row level security;
create index cheat_flags_hunt on public.cheat_flags (hunt_id, user_id);

-- The devices and networks each account plays from (the game's own random device ID, and the IP address), seen by the
-- server: the Prizes page shows winners who share either with another account.
create table public.device_sightings (
  user_id uuid not null references auth.users (id) on delete cascade,
  device text not null check (char_length(device) between 8 and 64),
  ip text not null default '',
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (user_id, device, ip)
);
alter table public.device_sightings enable row level security;
create index device_sightings_device on public.device_sightings (device);
create index device_sightings_ip on public.device_sightings (ip);

alter table public.idle_arrests drop constraint if exists idle_arrests_reason_check;
alter table public.idle_arrests add constraint idle_arrests_reason_check check (reason = any (array['idle', 'chase', 'cheat']));

-- How long anyone needs to read a chapter and name its place: a fast skim (5 words a second), 15 s to type and pick the
-- place, never under 30 s.
create or replace function public.reading_seconds(p_text text)
 returns integer language sql immutable set search_path to ''
as $function$
  select greatest(30, ceil(coalesce(array_length(regexp_split_to_array(trim(coalesce(p_text, '')), '\s+'), 1), 0) / 5.0)::integer + 15)
$function$;

create or replace function public.lock_guess(p_hunt uuid, p_lng double precision, p_lat double precision, p_name text)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  h public.hunts%rowtype;
  hp public.hunt_players%rowtype;
  k public.hunt_keys%rowtype;
  n integer;
  cycle double precision := public.riddle_answer_s() + public.riddle_wait_s();
  e double precision;
  here record;
  opened timestamptz;
  took double precision;
  needed integer;
  chapter text;
  parked text;
  rented text;
  arrested boolean := false;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if p_lng is null or p_lat is null or abs(p_lng) > 180 or abs(p_lat) > 90 or coalesce(length(trim(p_name)), 0) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'bad_place');
  end if;
  select * into h from public.hunts where id = p_hunt and published;
  if h.id is null or public.hunt_phase(h) <> 'live' then
    return jsonb_build_object('ok', false, 'reason', 'not_live');
  end if;
  select * into hp from public.hunt_players where hunt_id = p_hunt and user_id = uid for update;
  if hp.user_id is null or hp.finished_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'not_hunting');
  end if;
  n := hp.keys_held + 1;
  if hp.guess_n = n then
    return jsonb_build_object('ok', false, 'reason', 'locked') || public.riddle_clock(hp, n);
  end if;
  if h.story is not null then
    if hp.riddle_at > now() then
      return jsonb_build_object('ok', false, 'reason', 'too_late') || public.riddle_clock(hp, n);
    end if;
  else
    if hp.riddle_n is distinct from n or hp.riddle_at is null then
      return jsonb_build_object('ok', false, 'reason', 'not_started') || public.riddle_clock(hp, n);
    end if;
    if hp.riddle_at > now() then
      return jsonb_build_object('ok', false, 'reason', 'too_late') || public.riddle_clock(hp, n);
    end if;
    e := extract(epoch from now() - hp.riddle_at);
    if e - floor(e / cycle) * cycle >= public.riddle_answer_s() + 2 then
      return jsonb_build_object('ok', false, 'reason', 'too_late') || public.riddle_clock(hp, n);
    end if;
  end if;
  select lng, lat into here from public.player_positions where user_id = uid;
  -- When this key's chapter opened: the key before was won (its trial passed); the first key, when they joined the
  -- running hunt. Never the end of a trap's wait: a second answer after a wrong one had the whole wait to think.
  opened := coalesce((select max(a.ended_at) from public.trial_attempts a
                       where a.hunt_id = p_hunt and a.user_id = uid and a.status = 'passed' and a.key_n = n - 1),
                     greatest(hp.joined_at, h.starts_at));
  update public.hunt_players
     set guess_n = n, guess_lng = p_lng, guess_lat = p_lat, guess_name = left(trim(p_name), 120), guess_at = now(),
         leg_lng = here.lng, leg_lat = here.lat
   where hunt_id = p_hunt and user_id = uid
  returning * into hp;

  -- A story hunt: the right place, named faster than its chapter can be read? The police (owner, 4 Dec 2026)
  if h.story is not null then
    select * into k from public.hunt_keys s where s.hunt_id = p_hunt and s.n = hp.keys_held + 1;
    if k.n is not null and (public.distance_m(p_lng, p_lat, k.area_lng, k.area_lat) <= greatest(k.area_radius_m, 300)
                            or public.distance_m(p_lng, p_lat, k.spot_lng, k.spot_lat) <= 300) then
      chapter := coalesce(h.story -> 'chapters' -> (n::text) ->> 'text', '');
      if n = 1 then
        chapter := coalesce(h.story -> 'chapters' -> '0' ->> 'text', '') || ' ' || chapter;
      end if;
      needed := public.reading_seconds(chapter);
      took := extract(epoch from now() - opened);
      if took < needed then
        insert into public.cheat_flags (hunt_id, user_id, key_n, kind, seconds, needed, detail)
        values (p_hunt, uid, n, 'fast_answer', round(took::numeric, 1), needed, jsonb_build_object('place', left(trim(p_name), 120)));
        if (public.jailed(uid)).id is null and here.lng is not null then
          update public.player_vehicles
             set in_use = false, stranded_at = now(), lng = here.lng, lat = here.lat
           where user_id = uid and in_use and impounded_at is null
          returning kind into parked;
          select kind into rented from public.vehicle_rentals where user_id = uid and ended_at is null;
          if rented is not null then
            perform public.settle_rental(uid);
          end if;
          insert into public.idle_arrests (user_id, lng, lat, still_minutes, until, bail, rental_ended, reason, stars, parked_kind, remaining_s)
          values (uid, here.lng, here.lat, 0, 'infinity', 0, rented is not null, 'cheat', null, parked, 1800);
          update public.player_positions set mode = 'walk', resting_since = null where user_id = uid;
          arrested := true;
        end if;
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'arrested', arrested) || public.riddle_clock(hp, n);
end;
$function$;

-- No bail for an arrest over a suspiciously fast answer: the time is served
create or replace function public.pay_bail()
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  a public.idle_arrests%rowtype;
  balance bigint;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  a := public.jailed(uid);
  if a.id is null then
    return jsonb_build_object('ok', false, 'reason', 'free');
  end if;
  if a.reason = 'cheat' then
    return jsonb_build_object('ok', false, 'reason', 'no_bail');
  end if;
  if a.arrives_at is null or a.arrives_at > now() then
    return jsonb_build_object('ok', false, 'reason', 'not_yet');
  end if;
  begin
    balance := public.apply_coin_change(uid, -a.bail, 'spend', 'Bail (idling on a main road)', 'bail:' || a.id);
  exception when check_violation then
    return jsonb_build_object('ok', false, 'reason', 'coins', 'bail', a.bail);
  end;
  update public.idle_arrests set bailed_at = now() where id = a.id;
  update public.player_positions set still_since = 'infinity', on_main_road = false where user_id = uid; -- (counts again once they move)
  return jsonb_build_object('ok', true, 'balance', balance);
end;
$function$;

-- Story hunts: name the place before searching for the key (as the game already asks), so the answer's clock can't be
-- skipped by someone who already knows the spot
create or replace function public.search_here(p_hunt uuid, p_lng double precision, p_lat double precision, p_mode text)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  h public.hunts%rowtype;
  hp public.hunt_players%rowtype;
  k public.hunt_keys%rowtype;
  t public.trial_attempts%rowtype;
  pos jsonb;
  to_spot double precision;
  to_area double precision;
  total int;
  thrown jsonb;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select * into h from public.hunts where id = p_hunt and published;
  if not found or public.hunt_phase(h) <> 'live' then
    return jsonb_build_object('ok', false, 'reason', 'not_live');
  end if;
  select * into hp from public.hunt_players where hunt_id = p_hunt and user_id = uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_joined');
  end if;
  if hp.finished_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'finished');
  end if;
  thrown := public.settle_trial(p_hunt, uid);
  if thrown is not null then
    return jsonb_build_object('ok', false, 'reason', 'thrown') || thrown;
  end if;
  select * into t from public.trial_attempts where hunt_id = p_hunt and user_id = uid and status = 'active';
  if found then
    return jsonb_build_object('ok', true, 'result', 'trial', 'trial', public.trial_view(t, h.seconds_per_question));
  end if;
  if hp.riddle_n = hp.keys_held + 1 and hp.riddle_at is not null and hp.guess_n is distinct from hp.riddle_n then
    return jsonb_build_object('ok', false, 'reason', 'answer_first');
  end if;
  if h.story is not null and hp.guess_n is distinct from hp.keys_held + 1
     and exists (select 1 from public.hunt_keys s where s.hunt_id = p_hunt and s.n = hp.keys_held + 1 and not s.relay) then
    return jsonb_build_object('ok', false, 'reason', 'answer_first');
  end if;
  if hp.last_search_at > now() - interval '4 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'wait');
  end if;
  update public.hunt_players set last_search_at = now() where hunt_id = p_hunt and user_id = uid;
  pos := public.save_position(p_lng, p_lat, p_mode);
  if not (pos ->> 'ok')::boolean then
    return pos || jsonb_build_object('reason', 'position');
  end if;
  select * into k from public.hunt_keys where hunt_id = p_hunt and n = hp.keys_held + 1;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_key');
  end if;
  if k.house is not null and not exists (select 1 from jsonb_array_elements(k.house -> 'rooms') r
                                          where r ->> 'id' = hp.house_room and r ->> 'role' = 'right') then
    return jsonb_build_object('ok', false, 'reason', 'house');
  end if;
  to_spot := public.distance_m(p_lng, p_lat, k.spot_lng, k.spot_lat);
  to_area := public.distance_m(p_lng, p_lat, k.area_lng, k.area_lat);
  if to_spot <= 60 then
    select count(*) into total from public.hunt_keys where hunt_id = p_hunt;
    if k.trial_kind = 'quiz' then
      insert into public.trial_attempts (hunt_id, user_id, key_n, questions)
      values (p_hunt, uid, k.n, public.make_trial(k.category, h.questions_per_trial, least(3, 1 + ((k.n - 1) * 3) / greatest(total, 1))))
      returning * into t;
    else
      insert into public.trial_attempts (hunt_id, user_id, key_n, questions, kind, level, seed)
      values (p_hunt, uid, k.n, '[]'::jsonb,
              case when k.trial_kind = 'puzzle' then public.key_puzzle_kind(k.hunt_id, k.n) else k.trial_kind end,
              least(3, 1 + ((k.n - 1) * 3) / greatest(total, 1)), floor(random() * 2147483647)::bigint)
      returning * into t;
    end if;
    return jsonb_build_object('ok', true, 'result', 'trial', 'trial', public.trial_view(t, h.seconds_per_question));
  end if;
  if to_area <= k.area_radius_m or to_spot <= 1000 then
    update public.hunt_players set approach_key = k.n where hunt_id = p_hunt and user_id = uid;
    return jsonb_build_object('ok', true, 'result', 'area',
      'clue', coalesce(k.approach_clue, 'You''re in the right area. Follow the heat to the exact spot.'),
      'band', public.distance_band(to_spot));
  end if;
  return jsonb_build_object('ok', true, 'result', 'cold', 'band', public.distance_band(to_area));
end;
$function$;

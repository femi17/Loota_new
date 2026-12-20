-- Out of time on a box's puzzle in a story hunt's treasure building = thrown about 2 km away (owner, 20 Dec 2026:
-- "yes throw them away 2km, no waiting 30 or 90sec"). Replaces the 30-second jam. The box keeps its place in the
-- building (house_dug stays: they know which building it is); coming back, a new puzzle is set at once. A wrong answer
-- still lets them try again while the clock runs. The Djinn's Coin spares a throw, as it does for a Key Trial.

alter table public.house_room_puzzles add column if not exists thrown_at timestamptz;

-- Thrown from the key: a street 1.5–2.5 km from its spot (as fail_trial does), out of the building.
create or replace function public.throw_from_key(p_user uuid, p_hunt uuid, p_key integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  k public.hunt_keys%rowtype;
  bearing double precision := random() * 2 * pi();
  to_lng double precision;
  to_lat double precision;
  who text;
begin
  update public.hunt_players set house_room = null where hunt_id = p_hunt and user_id = p_user;
  if public.coin_saves(p_user) then
    select username into who from public.profiles where id = p_user;
    insert into public.wonder_events (wonder, user_id, username, hunt_id, message)
    values ('djinn_coin', p_user, who, p_hunt, who || '''s Djinn''s Coin glowed: they ran out of time at a lock and stood their ground!');
    select lng, lat into to_lng, to_lat from public.player_positions where user_id = p_user;
    return jsonb_build_object('lng', to_lng, 'lat', to_lat, 'saved', true);
  end if;
  select * into k from public.hunt_keys where hunt_id = p_hunt and n = p_key;
  select p.street_lng, p.street_lat into to_lng, to_lat from public.places p
   where p.street_lng is not null
     and p.lat between k.spot_lat - 0.03 and k.spot_lat + 0.03 and p.lng between k.spot_lng - 0.03 and k.spot_lng + 0.03
     and public.distance_m(k.spot_lng, k.spot_lat, p.street_lng, p.street_lat) between 1500 and 2500
   order by random() limit 1;
  if to_lng is null then
    to_lat := k.spot_lat + 2000 * cos(bearing) / 110574;
    to_lng := k.spot_lng + 2000 * sin(bearing) / (111320 * cos(radians(k.spot_lat)));
  end if;
  update public.player_positions set lng = to_lng, lat = to_lat, updated_at = now(), resting_since = null where user_id = p_user;
  update public.player_vehicles set lng = to_lng, lat = to_lat where user_id = p_user and in_use;
  return jsonb_build_object('lng', to_lng, 'lat', to_lat, 'saved', false);
end;
$$;
revoke all on function public.throw_from_key(uuid, uuid, integer) from public, anon, authenticated;

create or replace function public.house_room_try(p_user uuid, p_hunt uuid, p_room integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  s record;
  v public.house_room_puzzles%rowtype;
  landed jsonb;
begin
  select * into s from public.house_here(p_hunt, p_user);
  if s.reason is not null then
    return jsonb_build_object('ok', false, 'reason', s.reason);
  end if;
  if p_room = 1 and not public.house_inside(s.k, s.hp) then
    return jsonb_build_object('ok', false, 'reason', 'not_inside');
  end if;
  if public.house_chain_waiting(p_user, p_hunt, (s.k).n, p_room) is not null then
    return jsonb_build_object('ok', false, 'reason', 'chain', 'before', public.house_chain_waiting(p_user, p_hunt, (s.k).n, p_room));
  end if;
  select * into v from public.house_room_puzzles where user_id = p_user and hunt_id = p_hunt and key_n = (s.k).n and room = p_room for update;
  if v.room is null then
    return jsonb_build_object('ok', true, 'try', 0);
  end if;
  if v.solved_at is not null then
    return jsonb_build_object('ok', true, 'open', true, 'outcome', v.outcome);
  end if;
  -- Its own time (3 s grace for the network)
  if now() <= v.started_at + make_interval(secs => v.seconds + 3) then
    return jsonb_build_object('ok', true, 'try', v.tries);
  end if;
  -- Out of time, not yet thrown for it: thrown about 2 km away (once per try)
  if v.thrown_at is null then
    update public.house_room_puzzles set thrown_at = now()
     where user_id = p_user and hunt_id = p_hunt and key_n = (s.k).n and room = p_room;
    landed := public.throw_from_key(p_user, p_hunt, (s.k).n);
    return jsonb_build_object('ok', false, 'reason', 'thrown', 'lng', landed -> 'lng', 'lat', landed -> 'lat',
      'saved', coalesce((landed ->> 'saved')::boolean, false));
  end if;
  -- Back after the throw: a new puzzle at once
  return jsonb_build_object('ok', true, 'try', v.tries + 1);
end;
$$;

-- A new try clears the throw mark (so its own time-out throws again).
create or replace function public.house_room_ready(p_user uuid, p_hunt uuid, p_room integer, p_kind text, p_puzzle jsonb, p_solution jsonb, p_try integer, p_seconds integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  s record;
  v public.house_room_puzzles%rowtype;
  secs integer := greatest(20, least(300, coalesce(p_seconds, 60)));
begin
  select * into s from public.house_here(p_hunt, p_user);
  if s.reason is not null then
    return jsonb_build_object('ok', false, 'reason', s.reason);
  end if;
  if p_room = 1 and not public.house_inside(s.k, s.hp) then
    return jsonb_build_object('ok', false, 'reason', 'not_inside');
  end if;
  if p_room is null or p_room not between 1 and 7 then
    return jsonb_build_object('ok', false, 'reason', 'no_room');
  end if;
  if public.house_chain_waiting(p_user, p_hunt, (s.k).n, p_room) is not null then
    return jsonb_build_object('ok', false, 'reason', 'chain');
  end if;
  insert into public.house_room_puzzles (user_id, hunt_id, key_n, room, kind, puzzle, solution, started_at, tries, seconds)
  values (p_user, p_hunt, (s.k).n, p_room, p_kind, p_puzzle, p_solution, now(), coalesce(p_try, 0), secs)
  on conflict (user_id, hunt_id, key_n, room) do update
     set kind = excluded.kind, puzzle = excluded.puzzle, solution = excluded.solution, started_at = now(), tries = excluded.tries,
         seconds = excluded.seconds, thrown_at = null
   where public.house_room_puzzles.solved_at is null and public.house_room_puzzles.tries < excluded.tries;
  select * into v from public.house_room_puzzles where user_id = p_user and hunt_id = p_hunt and key_n = (s.k).n and room = p_room;
  if v.solved_at is not null then
    return jsonb_build_object('ok', true, 'room', p_room, 'open', true, 'outcome', v.outcome);
  end if;
  return jsonb_build_object('ok', true, 'room', p_room, 'open', false, 'kind', v.kind, 'puzzle', v.puzzle, 'seconds', v.seconds,
    'secondsLeft', greatest(0, ceil(extract(epoch from v.started_at + make_interval(secs => v.seconds) - now()))));
end;
$$;

-- Grammar has hearts (owner, 21 Dec 2026: "if user choose one, and fail. it already knows the second is the answer… the
-- grammar should have a life count, if 2 misses before the end of all the questions. It is counted as all fails").
-- Two hearts (three with an Owl Feather, kept in the puzzle as `lives`). Each wrong pick, checked by the game's server,
-- counts here; the last heart gone, the puzzle's clock is put out (started_at moved back past its time), so it fails
-- exactly as running out of time does: thrown about 2 km in a quarter's box, the lock jammed in the Djinn's world. A
-- reload doesn't refill the hearts: the misses are kept with the puzzle, and a new try starts with none.
-- (The Key Trial's grammar uses trial_attempts.lives, which puzzle_result already takes one of a miss.)

alter table public.house_room_puzzles add column if not exists misses smallint not null default 0;
alter table public.djinn_world_puzzles add column if not exists misses smallint not null default 0;

-- One wrong pick at a box's grammar puzzle. p_lives: its hearts (read from the puzzle by the game's server).
create or replace function public.house_room_miss(p_user uuid, p_hunt uuid, p_room integer, p_lives integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  s record;
  v public.house_room_puzzles%rowtype;
  lives integer := greatest(1, least(5, coalesce(p_lives, 2)));
begin
  select * into s from public.house_here(p_hunt, p_user);
  if s.reason is not null then
    return jsonb_build_object('ok', false, 'reason', s.reason);
  end if;
  update public.house_room_puzzles
     set misses = misses + 1,
         started_at = case when misses + 1 >= lives then now() - make_interval(secs => seconds + 4) else started_at end
   where user_id = p_user and hunt_id = p_hunt and key_n = (s.k).n and room = p_room
     and solved_at is null and now() <= started_at + make_interval(secs => seconds + 3)
  returning * into v;
  if v.room is null then
    return jsonb_build_object('ok', false, 'reason', 'late');
  end if;
  return jsonb_build_object('ok', true, 'misses', v.misses, 'livesLeft', greatest(0, lives - v.misses), 'out', v.misses >= lives);
end;
$$;

-- The same in the Djinn's world.
create or replace function public.djinn_world_room_miss(p_user uuid, p_room integer, p_lives integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  h record;
  v public.djinn_world_puzzles%rowtype;
  lives integer := greatest(1, least(5, coalesce(p_lives, 2)));
begin
  select * into h from public.djinn_world_here(p_user);
  if h.reason is not null then
    return jsonb_build_object('ok', false, 'reason', h.reason);
  end if;
  update public.djinn_world_puzzles
     set misses = misses + 1,
         started_at = case when misses + 1 >= lives then now() - make_interval(secs => seconds + 4) else started_at end
   where user_id = p_user and wager_id = h.wager_id and room = p_room
     and solved_at is null and now() <= started_at + make_interval(secs => seconds + 3)
  returning * into v;
  if v.room is null then
    return jsonb_build_object('ok', false, 'reason', 'late');
  end if;
  return jsonb_build_object('ok', true, 'misses', v.misses, 'livesLeft', greatest(0, lives - v.misses), 'out', v.misses >= lives);
end;
$$;

revoke execute on function public.house_room_miss(uuid, uuid, integer, integer), public.djinn_world_room_miss(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.house_room_miss(uuid, uuid, integer, integer), public.djinn_world_room_miss(uuid, integer, integer) to service_role;

-- A new try starts with no misses, and a puzzle under way says how many it has (a reload shows the right hearts).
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
         seconds = excluded.seconds, thrown_at = null, misses = 0
   where public.house_room_puzzles.solved_at is null and public.house_room_puzzles.tries < excluded.tries;
  select * into v from public.house_room_puzzles where user_id = p_user and hunt_id = p_hunt and key_n = (s.k).n and room = p_room;
  if v.solved_at is not null then
    return jsonb_build_object('ok', true, 'room', p_room, 'open', true, 'outcome', v.outcome);
  end if;
  return jsonb_build_object('ok', true, 'room', p_room, 'open', false, 'kind', v.kind, 'puzzle', v.puzzle, 'seconds', v.seconds,
    'secondsLeft', greatest(0, ceil(extract(epoch from v.started_at + make_interval(secs => v.seconds) - now()))), 'misses', v.misses);
end;
$$;

create or replace function public.djinn_world_room_ready(p_user uuid, p_room integer, p_kind text, p_puzzle jsonb, p_solution jsonb, p_try integer, p_seconds integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  h record;
  v public.djinn_world_puzzles%rowtype;
  secs integer := greatest(20, least(300, coalesce(p_seconds, 60)));
begin
  select * into h from public.djinn_world_here(p_user);
  if h.reason is not null then
    return jsonb_build_object('ok', false, 'reason', h.reason);
  end if;
  if p_room is null or p_room not between 1 and 7 then
    return jsonb_build_object('ok', false, 'reason', 'no_room');
  end if;
  if p_room = 1 and not public.djinn_world_inside(h.s, h.w) then
    return jsonb_build_object('ok', false, 'reason', 'not_inside');
  end if;
  if public.djinn_world_chain_waiting(p_user, h.wager_id, p_room) is not null then
    return jsonb_build_object('ok', false, 'reason', 'chain');
  end if;
  insert into public.djinn_world_puzzles (user_id, wager_id, room, kind, puzzle, solution, started_at, tries, seconds)
  values (p_user, h.wager_id, p_room, p_kind, p_puzzle, p_solution, now(), coalesce(p_try, 0), secs)
  on conflict (user_id, wager_id, room) do update
     set kind = excluded.kind, puzzle = excluded.puzzle, solution = excluded.solution, started_at = now(), tries = excluded.tries,
         seconds = excluded.seconds, misses = 0
   where public.djinn_world_puzzles.solved_at is null and public.djinn_world_puzzles.tries < excluded.tries;
  select * into v from public.djinn_world_puzzles where user_id = p_user and wager_id = h.wager_id and room = p_room;
  if v.solved_at is not null then
    return jsonb_build_object('ok', true, 'room', p_room, 'open', true, 'outcome', v.outcome);
  end if;
  return jsonb_build_object('ok', true, 'room', p_room, 'open', false, 'kind', v.kind, 'puzzle', v.puzzle, 'seconds', v.seconds,
    'secondsLeft', greatest(0, ceil(extract(epoch from v.started_at + make_interval(secs => v.seconds) - now()))), 'misses', v.misses);
end;
$$;

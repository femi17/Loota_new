-- A supply drop's puzzles one question at a time, with grammar's hearts (owner, 21 Dec 2026: the drop takes "the game
-- effect of the 3d world in fullscreen … not all question should be displayed at the same time"). Each answer is checked
-- by /api/drop/check; a wrong grammar pick costs a heart (drop_miss), and the last one gone puts the clock out, so the
-- next ask throws the hunter as a time-out does (as house_room_miss for a key's boxes).

alter table public.drop_runs add column if not exists misses integer not null default 0;

create or replace function public.drop_ready(p_user uuid, p_drop bigint, p_kind text, p_puzzle jsonb, p_solution jsonb, p_try integer, p_seconds integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  why text := public.drop_blocked(p_user, p_drop);
  v public.drop_runs%rowtype;
  secs integer := greatest(20, least(300, coalesce(p_seconds, 60)));
begin
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  if p_puzzle is not null then
    insert into public.drop_runs (drop_id, user_id, kind, puzzle, solution, started_at, seconds, tries, misses)
    values (p_drop, p_user, p_kind, p_puzzle, p_solution, now(), secs, coalesce(p_try, 0), 0)
    on conflict (drop_id, user_id) do update
       set kind = excluded.kind, puzzle = excluded.puzzle, solution = excluded.solution, started_at = now(),
           seconds = excluded.seconds, tries = excluded.tries, thrown_at = null, misses = 0
     where public.drop_runs.puzzle is null or public.drop_runs.tries < excluded.tries;
  end if;
  select * into v from public.drop_runs where drop_id = p_drop and user_id = p_user;
  if v.puzzle is null then
    return jsonb_build_object('ok', false, 'reason', 'retry');
  end if;
  return jsonb_build_object('ok', true, 'step', v.solved + 1, 'kind', v.kind, 'puzzle', v.puzzle, 'seconds', v.seconds,
    'secondsLeft', greatest(0, ceil(extract(epoch from v.started_at + make_interval(secs => v.seconds) - now()))),
    'misses', v.misses);
end;
$$;

-- A wrong pick in a puzzle with hearts (grammar): one heart gone; the last one puts the clock out
create or replace function public.drop_miss(p_user uuid, p_drop bigint, p_lives integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  why text := public.drop_blocked(p_user, p_drop);
  v public.drop_runs%rowtype;
  lives integer := greatest(1, least(5, coalesce(p_lives, 2)));
begin
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  update public.drop_runs
     set misses = misses + 1,
         started_at = case when misses + 1 >= lives then now() - make_interval(secs => seconds + 4) else started_at end
   where drop_id = p_drop and user_id = p_user and puzzle is not null
     and now() <= started_at + make_interval(secs => seconds + 3)
  returning * into v;
  if v.drop_id is null then
    return jsonb_build_object('ok', false, 'reason', 'late');
  end if;
  return jsonb_build_object('ok', true, 'misses', v.misses, 'livesLeft', greatest(0, lives - v.misses), 'out', v.misses >= lives);
end;
$$;

revoke all on function public.drop_miss(uuid, bigint, integer) from public, anon, authenticated;
grant execute on function public.drop_miss(uuid, bigint, integer) to service_role;

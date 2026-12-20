-- A supply-drop puzzle is never replaced by an empty one (two asks at once: one made the puzzle, the other found one
-- under way and sent none, then the first was solved in between). Without a puzzle to give, say so: the game asks again.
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
    insert into public.drop_runs (drop_id, user_id, kind, puzzle, solution, started_at, seconds, tries)
    values (p_drop, p_user, p_kind, p_puzzle, p_solution, now(), secs, coalesce(p_try, 0))
    on conflict (drop_id, user_id) do update
       set kind = excluded.kind, puzzle = excluded.puzzle, solution = excluded.solution, started_at = now(),
           seconds = excluded.seconds, tries = excluded.tries, thrown_at = null
     where public.drop_runs.puzzle is null or public.drop_runs.tries < excluded.tries;
  end if;
  select * into v from public.drop_runs where drop_id = p_drop and user_id = p_user;
  if v.puzzle is null then
    return jsonb_build_object('ok', false, 'reason', 'retry');
  end if;
  return jsonb_build_object('ok', true, 'step', v.solved + 1, 'kind', v.kind, 'puzzle', v.puzzle, 'seconds', v.seconds,
    'secondsLeft', greatest(0, ceil(extract(epoch from v.started_at + make_interval(secs => v.seconds) - now()))));
end;
$$;
revoke execute on function public.drop_ready(uuid, bigint, text, jsonb, jsonb, integer, integer) from public, anon, authenticated;

-- Each hunter's time for each key, for the leaderboards (owner, 23 Dec 2026: "let the leaderboard in both broadcast and
-- play have the time it takes to solve each round… like 11:30s"): as the share card's (hunt_recap), from the key before
-- (the first key: from when they joined, or the hunt's start if they joined before it), in seconds.
create or replace function public.hunt_key_times(p_hunt uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.user_id, 'name', p.username, 'times', t.times)), '[]'::jsonb)
  from (
    select x.user_id, jsonb_agg(greatest(0, round(extract(epoch from x.ended_at - coalesce(x.prev, x.started))))::int order by x.key_no) as times
    from (
      select a.user_id, a.key_no, a.ended_at, greatest(hp.joined_at, h.starts_at) as started,
             lag(a.ended_at) over (partition by a.user_id order by a.key_no) as prev
      from (select a.user_id, public.stop_key(p_hunt, a.key_n) as key_no, max(a.ended_at) as ended_at
              from public.trial_attempts a join public.hunt_keys s on s.hunt_id = a.hunt_id and s.n = a.key_n
             where a.hunt_id = p_hunt and a.status = 'passed' and not s.relay and a.ended_at is not null
             group by a.user_id, public.stop_key(p_hunt, a.key_n)) a
      join public.hunt_players hp on hp.hunt_id = p_hunt and hp.user_id = a.user_id
      join public.hunts h on h.id = p_hunt
    ) x
    group by x.user_id
  ) t
  join public.profiles p on p.id = t.user_id
$$;
revoke execute on function public.hunt_key_times(uuid) from public, anon;
grant execute on function public.hunt_key_times(uuid) to authenticated;

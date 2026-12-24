-- hunt_key_times, with the key each hunter is on now (owner, 24 Dec 2026: "the broadcast should only show the current key
-- timer"): every hunter in the hunt, their finished keys' seconds, `since` (when their current key began: their last key,
-- or joining / the start) and `done` (all keys found).
create or replace function public.hunt_key_times(p_hunt uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', hp.user_id, 'name', p.username, 'times', coalesce(t.times, '[]'::jsonb),
           'since', coalesce(t.last_at, greatest(hp.joined_at, h.starts_at)), 'done', hp.finished_at is not null)), '[]'::jsonb)
  from public.hunt_players hp
  join public.hunts h on h.id = hp.hunt_id
  join public.profiles p on p.id = hp.user_id
  left join (
    select x.user_id, max(x.ended_at) as last_at,
           jsonb_agg(greatest(0, round(extract(epoch from x.ended_at - coalesce(x.prev, x.started))))::int order by x.key_no) as times
    from (
      select a.user_id, a.key_no, a.ended_at, greatest(hp2.joined_at, h2.starts_at) as started,
             lag(a.ended_at) over (partition by a.user_id order by a.key_no) as prev
      from (select a.user_id, public.stop_key(p_hunt, a.key_n) as key_no, max(a.ended_at) as ended_at
              from public.trial_attempts a join public.hunt_keys s on s.hunt_id = a.hunt_id and s.n = a.key_n
             where a.hunt_id = p_hunt and a.status = 'passed' and not s.relay and a.ended_at is not null
             group by a.user_id, public.stop_key(p_hunt, a.key_n)) a
      join public.hunt_players hp2 on hp2.hunt_id = p_hunt and hp2.user_id = a.user_id
      join public.hunts h2 on h2.id = p_hunt
    ) x
    group by x.user_id
  ) t on t.user_id = hp.user_id
  where hp.hunt_id = p_hunt
$$;
revoke execute on function public.hunt_key_times(uuid) from public, anon;
grant execute on function public.hunt_key_times(uuid) to authenticated;

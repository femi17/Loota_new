-- Leaderboards: hunters level on keys (before anyone has a key, everyone) are no longer listed by who joined first,
-- which put the team's own accounts on top (owner, 20 Dec 2026: "push them down, and randomly show users on the
-- leaderboard, since no one has a key yet"). The tie-break is now: accounts that can't win prizes (staff, family, test)
-- last, then a shuffle that changes every 10 minutes. Real progress still ranks first: place, keys held, who got the
-- last key first.

create or replace function public.board_mix(p_user uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select case when coalesce(pr.prize_eligible, true) and not coalesce(pr.is_admin, false) then '0' else '1' end
         || md5(p_user::text || floor(extract(epoch from now()) / 600)::bigint::text)
    from public.profiles pr
   where pr.id = p_user
$$;

revoke all on function public.board_mix(uuid) from public, anon, authenticated;

-- Swap the old tie-break (joined_at) for board_mix in every leaderboard ordering.
do $$
declare
  f record;
  d text;
  n text;
begin
  for f in
    select * from (values
      ('public.broadcast_state(uuid,uuid)'::regprocedure, 'p.last_key_at nulls last, p.joined_at', 'p.last_key_at nulls last, public.board_mix(p.user_id)', 1),
      ('public.broadcast_motion(uuid,uuid)'::regprocedure, 'p.last_key_at nulls last, p.joined_at', 'p.last_key_at nulls last, public.board_mix(p.user_id)', 1),
      ('public.hunt_feed(uuid,timestamptz)'::regprocedure, 'p.last_key_at nulls last, p.joined_at', 'p.last_key_at nulls last, public.board_mix(p.user_id)', 1),
      ('public.public_hunt_field()'::regprocedure, 'last_key_at nulls last, joined_at', 'last_key_at nulls last, public.board_mix(user_id)', 1),
      ('public.public_hunt_field()'::regprocedure, 'keys_held desc, joined_at', 'keys_held desc, public.board_mix(user_id)', 2)
    ) v(fn, old, new, times)
  loop
    d := pg_get_functiondef(f.fn);
    if (length(d) - length(replace(d, f.old, ''))) / length(f.old) <> f.times then
      raise exception 'board_mix: % has % × "%" (expected %)', f.fn, (length(d) - length(replace(d, f.old, ''))) / length(f.old), f.old, f.times;
    end if;
    n := replace(d, f.old, f.new);
    execute n;
  end loop;
end
$$;

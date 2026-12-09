-- The hunters around the one the broadcast follows (owner, 10 Dec 2026: "build the group tag, but we can still show 10
-- users on the screen without issues right?"): the broadcast draws the nearest ten in 3D, as a hunter's own game does
-- (GameMap SHOW_MAX). broadcast_near: those ten (within about 400 m, not hidden by a Wonder, seen in the last half hour),
-- nearest first; broadcast_state sends them in full (their look) and broadcast_motion their motion, whatever their place.
create or replace function public.broadcast_near(p_hunt uuid, p_follow uuid) returns uuid[]
  language sql stable security definer set search_path = '' as $$
  select coalesce(array(
    select hp.user_id
      from public.hunt_players hp
      join public.player_positions pp on pp.user_id = hp.user_id
      join public.player_positions f on f.user_id = p_follow
     where hp.hunt_id = p_hunt and hp.user_id <> p_follow
       and abs(pp.lat - f.lat) < 0.004 and abs(pp.lng - f.lng) < 0.004
       and pp.updated_at > now() - interval '30 minutes'
       and not public.wonder_cloaked(hp.user_id, p_hunt)
     order by power(pp.lat - f.lat, 2) + power((pp.lng - f.lng) * cos(radians(f.lat)), 2)
     limit 10), '{}'::uuid[])
$$;
revoke execute on function public.broadcast_near(uuid, uuid) from public, anon, authenticated;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.broadcast_state(uuid, uuid)'::regprocedure);
  d := replace(d, $a$  total int;
$a$, $a$  total int;
  near uuid[];
$a$);
  d := replace(d, $a$select count(*) into total from public.hunt_keys where hunt_id = h.id;$a$,
                  $a$select count(*) into total from public.hunt_keys where hunt_id = h.id;
  near := public.broadcast_near(h.id, p_follow);$a$);
  d := replace(d, $a$when r.rk <= 30 or r.user_id = p_follow then$a$, $a$when r.rk <= 30 or r.user_id = p_follow or r.user_id = any(near) then$a$);
  if strpos(d, 'near uuid[];') = 0 or strpos(d, 'near := public.broadcast_near') = 0 or strpos(d, 'r.user_id = any(near)') = 0 then
    raise exception 'broadcast_state not as expected';
  end if;
  execute d;

  d := pg_get_functiondef('public.broadcast_motion(uuid, uuid)'::regprocedure);
  d := replace(d, $a$|| p_follow;$a$, $a$|| p_follow || public.broadcast_near(p_hunt, p_follow);$a$);
  if strpos(d, 'public.broadcast_near(p_hunt, p_follow)') = 0 then
    raise exception 'broadcast_motion not as expected';
  end if;
  execute d;
end $$;

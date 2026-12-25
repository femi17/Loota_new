-- Admins can take supply drops (owner, 25 Dec 2026: "let admin collect orb"). Family and test accounts
-- (prize_eligible = false, not admin) still can't take one in a published hunt.

create or replace function public.drop_blocked(p_user uuid, p_drop bigint)
 returns text
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  d public.hunt_drops%rowtype;
  pos public.player_positions%rowtype;
begin
  select * into d from public.hunt_drops where id = p_drop;
  if d.id is null or public.live_hunt_of(p_user) is distinct from d.hunt_id then
    return 'no_drop';
  end if;
  if d.claimed_by is not null then
    return 'claimed';
  end if;
  if now() < d.lands_at then
    return 'falling';
  end if;
  if now() > d.ends_at then
    return 'gone';
  end if;
  if not public.prize_eligible(p_user) and not coalesce((select is_admin from public.profiles where id = p_user), false)
     and (select published and not test_only from public.hunts where id = d.hunt_id) then
    return 'staff';
  end if;
  select * into pos from public.player_positions where user_id = p_user;
  if pos.user_id is null or public.distance_m(pos.lng, pos.lat, d.lng, d.lat) > 60 then
    return 'far';
  end if;
  if exists (select 1 from public.showdowns s where (s.thief = p_user or s.target = p_user) and s.status in ('challenged', 'running', 'fight')) then
    return 'duel';
  end if;
  return null;
end;
$function$;

create or replace function public.drop_view(p_user uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  hunt uuid := public.live_hunt_of(p_user);
  d public.hunt_drops%rowtype;
  v public.drop_runs%rowtype;
begin
  if hunt is null then
    return null;
  end if;
  select * into d from public.hunt_drops
   where hunt_id = hunt and ((claimed_at is null and ends_at > now() - interval '2 minutes') or claimed_at > now() - interval '2 minutes')
   order by id desc limit 1;
  if d.id is null then
    return null;
  end if;
  select * into v from public.drop_runs where drop_id = d.id and user_id = p_user;
  return jsonb_build_object('id', d.id, 'wonder', d.wonder, 'kinds', to_jsonb(d.kinds), 'lng', d.lng, 'lat', d.lat, 'place', d.place_name,
    'announcedAt', d.announced_at, 'landsAt', d.lands_at, 'endsAt', d.ends_at, 'claimedAt', d.claimed_at,
    'claimedBy', (select username from public.profiles where id = d.claimed_by), 'mine', d.claimed_by = p_user,
    'solved', coalesce(v.solved, 0),
    'racers', (select count(*) from public.drop_runs r where r.drop_id = d.id and (r.solved > 0 or r.puzzle is not null)),
    'staff', not public.prize_eligible(p_user) and not coalesce((select is_admin from public.profiles where id = p_user), false)
      and (select published and not test_only from public.hunts where id = d.hunt_id));
end;
$function$;

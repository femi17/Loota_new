-- Supply drops in a test hunt (owner, 21 Dec 2026: a test hunt "so I too can test it"): the team's own accounts can't
-- take drops in a real hunt, but in a test hunt everyone in it is the team, so there they can, and their chapters
-- count for the chapter drops.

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
  if not public.prize_eligible(p_user) and (select published and not test_only from public.hunts where id = d.hunt_id) then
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
    'staff', not public.prize_eligible(p_user) and (select published and not test_only from public.hunts where id = d.hunt_id));
end;
$function$;

create or replace function public.drop_tick()
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  h public.hunts%rowtype;
  c public.hunt_drop_clock%rowtype;
  act public.hunt_drops%rowtype;
  top integer;
  total integer;
  seen integer;
begin
  for h in select * from public.hunts where published and now() between starts_at and ends_at loop
    if public.hunt_phase(h) <> 'live' then
      continue;
    end if;
    select * into c from public.hunt_drop_clock where hunt_id = h.id;
    if c.hunt_id is null then
      insert into public.hunt_drop_clock (hunt_id, next_at) values (h.id, now() + make_interval(mins => 20 + floor(random() * 26)::integer))
      on conflict do nothing;
      continue;
    end if;
    select count(*) into total from public.hunt_keys where hunt_id = h.id;
    select coalesce(max(hp.keys_held), 0) into top from public.hunt_players hp where hp.hunt_id = h.id and (h.test_only or public.prize_eligible(hp.user_id));
    seen := least(greatest(c.chapters_seen, top), greatest(total - 1, 0));
    if seen > c.chapters_seen then
      update public.hunt_drop_clock set chapters_seen = seen where hunt_id = h.id;
    end if;
    if h.ends_at - now() < interval '40 minutes' then
      continue;
    end if;
    select * into act from public.hunt_drops where hunt_id = h.id and claimed_at is null and ends_at > now() order by id desc limit 1;
    if c.chapters_dropped < seen then
      if act.id is null then
        perform public.drop_make(h.id, 'chapter');
        update public.hunt_drop_clock
           set chapters_dropped = chapters_dropped + 1,
               next_at = greatest(next_at, now() + make_interval(mins => 45 + floor(random() * 46)::integer))
         where hunt_id = h.id;
      end if;
      continue;
    end if;
    if now() < c.next_at then
      continue;
    end if;
    if act.id is not null then
      update public.hunt_drop_clock set next_at = act.ends_at + make_interval(mins => 10 + floor(random() * 16)::integer) where hunt_id = h.id;
      continue;
    end if;
    if not exists (select 1 from public.hunt_players where hunt_id = h.id and finished_at is null) then
      update public.hunt_drop_clock set next_at = now() + interval '10 minutes' where hunt_id = h.id;
      continue;
    end if;
    perform public.drop_make(h.id, 'clock');
    update public.hunt_drop_clock set next_at = now() + make_interval(mins => 45 + floor(random() * 46)::integer) where hunt_id = h.id;
  end loop;
end;
$function$;

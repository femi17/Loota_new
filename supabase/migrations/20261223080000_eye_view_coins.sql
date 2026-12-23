-- The Eye of the Djinn shows one hunter at a time with their coins (owner, 23 Dec 2026); an id keeps its turn order.
create or replace function public.eye_view()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select e.hunt_id into hunt from public.wonder_events e
   where e.wonder = 'eye_of_the_djinn' and e.user_id = uid and e.ends_at > now() order by e.id desc limit 1;
  if hunt is null then
    return null;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', hp.user_id, 'name', pr.username, 'lng', pp.lng, 'lat', pp.lat, 'keysHeld', hp.keys_held,
             'coins', coalesce(pr.coins, 0),
             'chasing', case when k.n is not null then jsonb_build_object('key', k.n, 'lng', k.area_lng, 'lat', k.area_lat, 'radiusM', k.area_radius_m) end))
      from public.hunt_players hp
      join public.profiles pr on pr.id = hp.user_id
      join public.player_positions pp on pp.user_id = hp.user_id
      left join public.hunt_keys k on k.hunt_id = hp.hunt_id and k.n = hp.keys_held + 1
     where hp.hunt_id = hunt and hp.user_id <> uid and hp.finished_at is null and not public.wonder_cloaked(hp.user_id, hunt)), '[]'::jsonb);
end;
$function$;

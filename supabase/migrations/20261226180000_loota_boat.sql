-- The Loota boat (owner, 26 Dec 2026, after a hunter at Tarkwa Bay couldn't reach Key 4 across the harbour channel:
-- "include loota boat, so users can travel on way to the other side should they need to cross. build this"). From the
-- shore the hunter stands on, straight across the water to the other side, up to 20 km. The game works out the water
-- from the map's tiles (src/game/water.ts: it must start within 400 m of the hunter and run for 60 m or more) and where
-- the boat puts them ashore; here the server checks what it can: where the hunter is, the distance, the dome, and the
-- fare. A boat is a trip like a bus or a taxi (transit_trips, mode 'boat'): finish_trip, cancel_trip (a refund before it
-- leaves) and a Fast Pass (no wait) work as they do for the others.
--
-- At 30 km/h in a straight line it is no quicker than a taxi on the roads (45 km/h, the roads about 1.4 times the
-- straight line), and a little dearer (10 coins plus 3 a km, against a taxi's 8 plus 2 a road km), so it only helps
-- where there's water in the way.
set lock_timeout = '8s';

alter table public.transit_trips
  drop constraint transit_trips_mode_check,
  add constraint transit_trips_mode_check check (mode = any (array['bus', 'train', 'plane', 'taxi', 'boat']));

create or replace function public.transit_speed(p_mode text)
 returns double precision
 language sql
 immutable
 set search_path to ''
as $function$
  select case p_mode when 'bus' then 25 when 'train' then 70 when 'plane' then 750 when 'taxi' then 45 when 'boat' then 30 end / 3.6 * 12;
$function$;

create or replace function public.transit_wait_s(p_mode text, p_fast_pass boolean)
 returns integer
 language sql
 immutable
 set search_path to ''
as $function$
  select case p_mode
    when 'bus' then case when p_fast_pass then 0 else 20 end
    when 'train' then case when p_fast_pass then 0 else 30 end
    when 'plane' then case when p_fast_pass then 60 else 180 end
    when 'boat' then case when p_fast_pass then 0 else 30 end
  end;
$function$;

create or replace function public.transit_fare(p_mode text, p_metres double precision)
 returns integer
 language sql
 immutable
 set search_path to ''
as $function$
  select case p_mode
    when 'bus' then case when p_metres > 40000 then 20 + ceil(p_metres / 1000 * 0.4) else 3 + ceil(p_metres / 1000) end
    when 'train' then 5 + ceil(p_metres / 2000)
    when 'plane' then 80 + ceil(p_metres / 1000 * 0.15)
    when 'taxi' then 8 + ceil(p_metres / 1000 * 2)
    when 'boat' then 10 + ceil(p_metres / 1000 * 3)
  end::integer;
$function$;

create or replace function public.boat_range_m()
 returns double precision
 language sql
 immutable
 set search_path to ''
as $function$ select 20000::double precision $function$;

-- Board the Loota boat from where the hunter is to (p_lng, p_lat), the shore across the water, named p_name.
create or replace function public.start_boat(p_lng double precision, p_lat double precision, p_name text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  pos public.player_positions%rowtype;
  metres double precision;
  fare integer;
  balance bigint;
  trip public.transit_trips%rowtype;
  wait integer := public.transit_wait_s('boat', false);
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if p_lng is null or p_lat is null or p_lng not between -180 and 180 or p_lat not between -85 and 85 then
    return jsonb_build_object('ok', false, 'reason', 'route');
  end if;
  -- Arrested (the idling law): the police have them; no travelling
  if (public.jailed(uid)).id is not null then
    return jsonb_build_object('ok', false, 'reason', 'arrested');
  end if;
  -- Chased by the police: no getting away on a boat either
  if public.chased(uid) then
    return jsonb_build_object('ok', false, 'reason', 'chased');
  end if;
  if exists (select 1 from public.transit_trips where user_id = uid and ended_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'on_trip');
  end if;
  -- A rental must be returned first; your own vehicle goes into your pocket (below, once it's certain).
  if exists (select 1 from public.vehicle_rentals where user_id = uid and ended_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'vehicle');
  end if;
  select * into pos from public.player_positions where user_id = uid;
  if pos.user_id is null then
    return jsonb_build_object('ok', false, 'reason', 'far');
  end if;
  metres := public.distance_m(pos.lng, pos.lat, p_lng, p_lat);
  if metres < 150 then
    return jsonb_build_object('ok', false, 'reason', 'near');
  end if;
  if metres > public.boat_range_m() then
    return jsonb_build_object('ok', false, 'reason', 'too_far');
  end if;
  if public.dome_blocking(uid, p_lng, p_lat) is not null then
    return jsonb_build_object('ok', false, 'reason', 'dome');
  end if;

  fare := public.transit_fare('boat', metres);
  begin
    balance := public.apply_coin_change(uid, -fare, 'spend', 'Loota boat fare to ' || left(coalesce(nullif(trim(p_name), ''), 'the other side'), 80), null);
  exception when check_violation then
    return jsonb_build_object('ok', false, 'reason', 'coins', 'fare', fare);
  end;

  perform public.pocket_vehicle(uid);
  insert into public.transit_trips (user_id, mode, from_name, to_name, to_lng, to_lat, path, path_m, fare, departs_at, arrives_at, ride_s)
  values (uid, 'boat', 'the shore', left(coalesce(nullif(trim(p_name), ''), 'the other side'), 80), p_lng, p_lat,
          jsonb_build_array(jsonb_build_array(pos.lng, pos.lat), jsonb_build_array(p_lng, p_lat)), metres, fare,
          now() + make_interval(secs => wait),
          now() + make_interval(secs => wait + metres / public.transit_speed('boat')),
          metres / public.transit_speed('boat'))
  returning * into trip;

  return jsonb_build_object('ok', true, 'balance', balance, 'trip', public.trip_json(trip));
end;
$function$;
revoke all on function public.start_boat(double precision, double precision, text) from public, anon;
grant execute on function public.start_boat(double precision, double precision, text) to authenticated;

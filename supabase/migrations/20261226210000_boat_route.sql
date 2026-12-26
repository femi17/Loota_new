-- The Loota boat goes round the land over the water (owner, 26 Dec 2026: "I am on the last road close to the shore. No more
-- road… It says Tarkwa Bay is out on the water"). The game works out the way over the water from the map's tiles
-- (water.ts boatRoute); this takes that way: from where you are, down to the boat (up to 800 m off), over the water and
-- ashore. The fare and time go by its whole length. start_boat (straight across) stays for older pages.
create or replace function public.start_boat_route(p_path jsonb, p_name text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  pos public.player_positions%rowtype;
  n integer;
  pt jsonb;
  lng double precision;
  lat double precision;
  prev_lng double precision;
  prev_lat double precision;
  path jsonb := '[]'::jsonb;
  metres double precision := 0;
  last_lng double precision;
  last_lat double precision;
  fare integer;
  balance bigint;
  trip public.transit_trips%rowtype;
  wait integer := public.transit_wait_s('boat', false);
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if p_path is null or jsonb_typeof(p_path) <> 'array' then
    return jsonb_build_object('ok', false, 'reason', 'route');
  end if;
  n := jsonb_array_length(p_path);
  if n < 3 or n > 80 then
    return jsonb_build_object('ok', false, 'reason', 'route');
  end if;
  if (public.jailed(uid)).id is not null then
    return jsonb_build_object('ok', false, 'reason', 'arrested');
  end if;
  if public.chased(uid) then
    return jsonb_build_object('ok', false, 'reason', 'chased');
  end if;
  if exists (select 1 from public.transit_trips where user_id = uid and ended_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'on_trip');
  end if;
  if exists (select 1 from public.vehicle_rentals where user_id = uid and ended_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'vehicle');
  end if;
  select * into pos from public.player_positions where user_id = uid;
  if pos.user_id is null then
    return jsonb_build_object('ok', false, 'reason', 'far');
  end if;

  -- The way, from where the server has you (the game's first point must be about there)
  for i in 0 .. n - 1 loop
    pt := p_path -> i;
    if jsonb_typeof(pt) <> 'array' or jsonb_typeof(pt -> 0) <> 'number' or jsonb_typeof(pt -> 1) <> 'number' then
      return jsonb_build_object('ok', false, 'reason', 'route');
    end if;
    lng := (pt ->> 0)::double precision;
    lat := (pt ->> 1)::double precision;
    if lng not between -180 and 180 or lat not between -85 and 85 then
      return jsonb_build_object('ok', false, 'reason', 'route');
    end if;
    if i = 0 then
      if public.distance_m(pos.lng, pos.lat, lng, lat) > 100 then
        return jsonb_build_object('ok', false, 'reason', 'far');
      end if;
      lng := pos.lng;
      lat := pos.lat;
    else
      -- Down to the boat: the water must be near
      if i = 1 and public.distance_m(pos.lng, pos.lat, lng, lat) > 900 then
        return jsonb_build_object('ok', false, 'reason', 'shore');
      end if;
      metres := metres + public.distance_m(prev_lng, prev_lat, lng, lat);
    end if;
    path := path || jsonb_build_array(jsonb_build_array(lng, lat));
    prev_lng := lng;
    prev_lat := lat;
  end loop;
  last_lng := prev_lng;
  last_lat := prev_lat;

  if public.distance_m(pos.lng, pos.lat, last_lng, last_lat) < 150 then
    return jsonb_build_object('ok', false, 'reason', 'near');
  end if;
  if public.distance_m(pos.lng, pos.lat, last_lng, last_lat) > public.boat_range_m() or metres > 30000 then
    return jsonb_build_object('ok', false, 'reason', 'too_far');
  end if;
  if public.dome_blocking(uid, last_lng, last_lat) is not null then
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
  values (uid, 'boat', 'the shore', left(coalesce(nullif(trim(p_name), ''), 'the other side'), 80), last_lng, last_lat,
          path, metres, fare,
          now() + make_interval(secs => wait),
          now() + make_interval(secs => wait + metres / public.transit_speed('boat')),
          metres / public.transit_speed('boat'))
  returning * into trip;

  return jsonb_build_object('ok', true, 'balance', balance, 'trip', public.trip_json(trip));
end;
$function$;
revoke all on function public.start_boat_route(jsonb, text) from public, anon;
grant execute on function public.start_boat_route(jsonb, text) to authenticated;

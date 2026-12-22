-- Mirror copies take buses and trains too (owner, 22 Dec 2026: "build the buses and trains too"), as hunters do: a city
-- bus within 40 km (any stop), a long bus only between motor parks (up to 1,500 km), a train only between stations on
-- one line. The trip is the flight's: on the road to the stop (its vehicle parked there), wait for the bus or train
-- (20 / 30 s; the fare from the hunter's coins when it boards, or it waits there for coins), ride, walk on. Every ride
-- takes the game's own time for it (bus_s, train_s, flight_s), so each copy on a ride has its own pace (ride_mps).
-- While on a bus, a train or a plane a copy isn't seen or challenged, and can't be sent elsewhere or become.

alter table public.mirror_copies drop constraint if exists mirror_copies_mode_check;
alter table public.mirror_copies add constraint mirror_copies_mode_check
  check (mode in ('walk', 'bicycle', 'motorbike', 'car', 'plane', 'bus', 'train'));
alter table public.mirror_copies add column if not exists ride_mps double precision;

create or replace function public.mirror_riding(p_mode text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_mode in ('plane', 'bus', 'train'), false);
$$;
create or replace function public.mirror_speed(p_mode text) returns double precision language sql immutable set search_path = '' as $$
  select case when public.mirror_riding(p_mode) then public.transit_speed(p_mode) else public.base_speed(p_mode) end;
$$;
create or replace function public.mirror_epm(p_mode text) returns double precision language sql immutable set search_path = '' as $$
  select case when public.mirror_riding(p_mode) then 0 else public.energy_per_m(p_mode) end;
$$;
-- How long the game takes for a ride of `p_m` metres (what a hunter's own ride takes)
create or replace function public.mirror_ride_s(p_kind text, p_m double precision) returns double precision language sql immutable set search_path = '' as $$
  select case p_kind when 'bus' then public.bus_s(p_m) when 'train' then public.train_s(p_m) else public.flight_s(p_m) end;
$$;
-- A copy's pace now: its ride's own, or how it travels
create or replace function public.mirror_copy_speed(c public.mirror_copies) returns double precision language sql stable set search_path = '' as $$
  select case when public.mirror_riding(c.mode) then coalesce(c.ride_mps, public.mirror_speed(c.mode)) else public.base_speed(c.mode) end;
$$;

-- A train line's track from one station to another (`p_a`, `p_b`: metres along it), as a path.
create or replace function public.mirror_line_slice(p_line text, p_a double precision, p_b double precision)
 returns jsonb
 language plpgsql
 stable
 set search_path to ''
as $function$
declare
  path jsonb;
  pts integer;
  i integer;
  cum double precision := 0;
  lo double precision := least(p_a, p_b);
  hi double precision := greatest(p_a, p_b);
  out_ jsonb := '[]'::jsonb;
begin
  select l.path into path from public.transit_lines l where l.id = p_line;
  if path is null or jsonb_typeof(path) <> 'array' then
    return null;
  end if;
  pts := jsonb_array_length(path);
  for i in 0 .. pts - 1 loop
    if i > 0 then
      cum := cum + public.distance_m((path -> (i - 1) ->> 0)::double precision, (path -> (i - 1) ->> 1)::double precision,
                                     (path -> i ->> 0)::double precision, (path -> i ->> 1)::double precision);
    end if;
    exit when cum > hi;
    if cum >= lo then
      out_ := out_ || jsonb_build_array(path -> i);
    end if;
  end loop;
  if p_a > p_b then
    select coalesce(jsonb_agg(e order by o desc), '[]'::jsonb) into out_ from jsonb_array_elements(out_) with ordinality as x(e, o);
  end if;
  return out_;
end;
$function$;

create or replace function public.mirror_path_m(p jsonb) returns double precision language sql immutable set search_path = '' as $$
  select coalesce(sum(public.distance_m((p -> (i - 1) ->> 0)::double precision, (p -> (i - 1) ->> 1)::double precision,
                                        (p -> i ->> 0)::double precision, (p -> i ->> 1)::double precision)), 0)
    from generate_series(1, greatest(0, jsonb_array_length(p) - 1)) i;
$$;

-- The next leg of a copy's trip, from `p_at` (when the last one ended): wait at the stop (pay), ride, walk on.
create or replace function public.mirror_next_leg(p_uid uuid, p_n integer, p_at timestamptz)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  c public.mirror_copies%rowtype;
  leg jsonb;
  ride_kind text;
  fare integer;
  purse bigint;
  m double precision;
begin
  select * into c from public.mirror_copies where user_id = p_uid and n = p_n for update;
  if c.plan is null or jsonb_array_length(c.plan) = 0 then
    return;
  end if;
  leg := c.plan -> 0;
  ride_kind := coalesce(leg ->> 'mode', 'plane');
  if leg ->> 'k' = 'checkin' then
    -- At the stop: what it rode there stays parked; the fare, from the hunter's coins
    if c.mode in ('bicycle', 'motorbike', 'car') then
      update public.player_vehicles
         set in_use = false, stranded_at = p_at, lng = (leg ->> 'lng')::double precision, lat = (leg ->> 'lat')::double precision
       where user_id = p_uid and kind = c.mode;
    end if;
    update public.mirror_copies
       set mode = 'walk', path = jsonb_build_array(jsonb_build_array(leg -> 'lng', leg -> 'lat')), path_m = 0, gone_m = 0, leg_end_m = 0,
           departed_at = p_at, settled_at = p_at, ride_mps = null
     where user_id = p_uid and n = p_n;
    fare := coalesce((leg ->> 'fare')::integer, 0);
    select coins into purse from public.profiles where id = p_uid;
    if coalesce(purse, 0) >= fare then
      if fare > 0 then
        perform public.apply_coin_change(p_uid, -fare, 'spend',
          case ride_kind when 'bus' then 'Bus fare' when 'train' then 'Train ticket' else 'Plane ticket' end
            || ' for your Mirror copy to ' || coalesce(leg ->> 'to', 'another stop'), null);
      end if;
      update public.mirror_copies
         set state = 'checkin', state_until = p_at + make_interval(secs => public.transit_wait_s(ride_kind, false)),
             note = 'fare:' || fare, coins_used = coins_used + fare, plan = plan - 0
       where user_id = p_uid and n = p_n;
    else
      update public.mirror_copies set state = 'stuck', state_until = null, note = 'fare' where user_id = p_uid and n = p_n;
    end if;
  elsif leg ->> 'k' in ('fly', 'ride') then
    m := (leg ->> 'm')::double precision;
    update public.mirror_copies
       set mode = ride_kind, path = leg -> 'path', path_m = m, gone_m = 0, leg_end_m = m,
           ride_mps = coalesce((leg ->> 'mps')::double precision, greatest(m, 1) / public.mirror_ride_s(ride_kind, m)),
           departed_at = p_at, settled_at = p_at, state = 'go', state_until = null,
           note = case when ride_kind = 'plane' then 'flying' else 'riding' end, plan = plan - 0
     where user_id = p_uid and n = p_n;
  else
    update public.mirror_copies
       set mode = 'walk', path = leg -> 'path', path_m = (leg ->> 'm')::double precision, gone_m = 0, leg_end_m = 0, ride_mps = null,
           departed_at = p_at, settled_at = p_at, state = 'go', state_until = null,
           note = case when c.mode = 'plane' then 'landed' else 'alighted' end, plan = plan - 0
     where user_id = p_uid and n = p_n;
  end if;
end;
$function$;
revoke execute on function public.mirror_next_leg(uuid, integer, timestamptz) from public, anon, authenticated;

-- Everywhere a plane was special, a bus and a train are too; each ride at its own pace.
do $patch$
declare
  jobs text[][] := array[
    array['public.mirror_gone_m(public.mirror_copies)', 'public.mirror_speed(c.mode)', 'public.mirror_copy_speed(c)'],
    array['public.mirror_settle(uuid)', 'public.mirror_speed(c.mode)', 'public.mirror_copy_speed(c)'],
    array['public.mirror_settle(uuid)', $q$c.mode <> 'plane'$q$, $q$not public.mirror_riding(c.mode)$q$],
    array['public.mirror_settle(uuid)', $q$and mode <> 'plane'$q$, $q$and not public.mirror_riding(mode)$q$],
    array['public.mirror_settle(uuid)', $q$and mode = 'plane'$q$, $q$and public.mirror_riding(mode)$q$],
    array['public.mirror_state()', 'public.mirror_speed(c.mode)', 'public.mirror_copy_speed(c)'],
    array['public.mirror_state()', $q$jsonb_build_object('k', l ->> 'k', 'to'$q$,
          $q$jsonb_build_object('k', l ->> 'k', 'mode', coalesce(l ->> 'mode', case when l ->> 'k' in ('checkin', 'fly') then 'plane' end), 'to'$q$],
    array['public.mirror_send(integer,jsonb,text)', $q$  if c.mode = 'plane' then
    return jsonb_build_object('ok', false, 'reason', 'flying');$q$, $q$  if public.mirror_riding(c.mode) then
    return jsonb_build_object('ok', false, 'reason', case when c.mode = 'plane' then 'flying' else 'riding' end);$q$],
    array['public.mirror_send(integer,jsonb,text)', 'public.mirror_speed(c.mode) * 8', 'public.mirror_copy_speed(c) * 8'],
    array['public.mirror_send(integer,jsonb,text)', 'note = null, plan = null', 'note = null, plan = null, ride_mps = null'],
    array['public.mirror_swap(uuid,integer,double precision,double precision,boolean)', $q$  if c.mode = 'plane' then
    return jsonb_build_object('ok', false, 'reason', 'flying');$q$, $q$  if public.mirror_riding(c.mode) then
    return jsonb_build_object('ok', false, 'reason', case when c.mode = 'plane' then 'flying' else 'riding' end);$q$],
    array['public.hunters_near()', $q$c.mode <> 'plane'$q$, $q$not public.mirror_riding(c.mode)$q$],
    array['public.showdown_targets()', $q$c.mode <> 'plane'$q$, $q$not public.mirror_riding(c.mode)$q$]
  ];
  i integer;
  d text;
begin
  for i in 1 .. array_length(jobs, 1) loop
    d := pg_get_functiondef(jobs[i][1]::regprocedure);
    if position(jobs[i][2] in d) = 0 then
      if position(jobs[i][3] in d) > 0 then
        continue; -- (already changed)
      end if;
      raise exception '%: text to change not found: %', jobs[i][1], jobs[i][2];
    end if;
    execute replace(d, jobs[i][2], jobs[i][3]);
  end loop;
end;
$patch$;
revoke execute on function public.mirror_settle(uuid) from public, anon, authenticated;
revoke execute on function public.mirror_swap(uuid, integer, double precision, double precision, boolean) from public, anon, authenticated;

-- The rides copy `p_n` could take to a place: a bus (city, or motor park to motor park), a train (one line), a flight.
create or replace function public.mirror_trips(p_n integer, p_to_lng double precision, p_to_lat double precision)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  c public.mirror_copies%rowtype;
  here record;
  straight double precision;
  a record;
  b record;
  best_a record;
  best_b record;
  best double precision;
  s jsonb;
  ride_m double precision;
  opts jsonb := '[]'::jsonb;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select * into c from public.mirror_copies where user_id = uid and n = p_n;
  if c.user_id is null or c.ended_at is not null or c.until <= now() then
    return jsonb_build_object('ok', false, 'reason', 'no_mirror');
  end if;
  select * into here from public.mirror_pos(c);
  straight := public.distance_m(here.lng, here.lat, p_to_lng, p_to_lat);

  -- A bus: in town from the stops nearest each end; further, from motor park to motor park
  if straight <= public.bus_range_m() then
    s := public.stops_near('bus', here.lng, here.lat, 1) -> 0;
    select (s ->> 'id')::bigint as id, s ->> 'name' as name, (s ->> 'lng')::double precision as lng, (s ->> 'lat')::double precision as lat,
           (s ->> 'metres')::double precision as m into a;
    s := public.stops_near('bus', p_to_lng, p_to_lat, 1) -> 0;
    select (s ->> 'id')::bigint as id, s ->> 'name' as name, (s ->> 'lng')::double precision as lng, (s ->> 'lat')::double precision as lat,
           (s ->> 'metres')::double precision as m into b;
  else
    select st.id, st.name, st.lng, st.lat, public.distance_m(here.lng, here.lat, st.lng, st.lat) as m into a
      from public.transit_stops st where st.kind = 'bus' and st.park order by public.distance_m(here.lng, here.lat, st.lng, st.lat) limit 1;
    select st.id, st.name, st.lng, st.lat, public.distance_m(p_to_lng, p_to_lat, st.lng, st.lat) as m into b
      from public.transit_stops st where st.kind = 'bus' and st.park order by public.distance_m(p_to_lng, p_to_lat, st.lng, st.lat) limit 1;
  end if;
  if a.id is not null and b.id is not null and a.id <> b.id then
    ride_m := public.distance_m(a.lng, a.lat, b.lng, b.lat);
    if ride_m >= 150 and ride_m <= 1500000 and a.m + b.m < straight and greatest(a.m, b.m) <= greatest(5000, straight * 0.1) then -- (no long walk to or from it)
      ride_m := ride_m * 1.25; -- (by road: the phone finds the real way)
      opts := opts || jsonb_build_array(jsonb_build_object('kind', 'bus',
        'from', jsonb_build_object('id', a.id, 'name', a.name, 'lng', a.lng, 'lat', a.lat, 'metres', round(a.m)),
        'to', jsonb_build_object('id', b.id, 'name', b.name, 'lng', b.lng, 'lat', b.lat, 'metres', round(b.m)),
        'rideM', round(ride_m), 'fare', public.transit_fare('bus', ride_m), 'waitS', public.transit_wait_s('bus', false),
        'rideS', ceil(public.mirror_ride_s('bus', ride_m))));
    end if;
  end if;

  -- A train: of the stations near the copy, the one whose line passes nearest the place
  best := null;
  for s in select value from jsonb_array_elements(public.stops_near('train', here.lng, here.lat, 6)) loop
    continue when s ->> 'line_id' is null;
    select st.id, st.name, st.lng, st.lat, st.along_m, public.distance_m(p_to_lng, p_to_lat, st.lng, st.lat) as m into b
      from public.transit_stops st where st.kind = 'train' and st.line_id = s ->> 'line_id'
     order by public.distance_m(p_to_lng, p_to_lat, st.lng, st.lat) limit 1;
    continue when b.id is null or b.id = (s ->> 'id')::bigint;
    if best is null or (s ->> 'metres')::double precision + b.m < best then
      best := (s ->> 'metres')::double precision + b.m;
      select (s ->> 'id')::bigint as id, s ->> 'name' as name, (s ->> 'lng')::double precision as lng, (s ->> 'lat')::double precision as lat,
             (s ->> 'metres')::double precision as m, s ->> 'line' as line, st.along_m into best_a
        from public.transit_stops st where st.id = (s ->> 'id')::bigint;
      best_b := b;
    end if;
  end loop;
  if best is not null and best < straight * 0.8 and greatest(best_a.m, best_b.m) <= greatest(5000, straight * 0.1) then
    ride_m := abs(best_b.along_m - best_a.along_m);
    opts := opts || jsonb_build_array(jsonb_build_object('kind', 'train', 'line', best_a.line,
      'from', jsonb_build_object('id', best_a.id, 'name', best_a.name, 'lng', best_a.lng, 'lat', best_a.lat, 'metres', round(best_a.m)),
      'to', jsonb_build_object('id', best_b.id, 'name', best_b.name, 'lng', best_b.lng, 'lat', best_b.lat, 'metres', round(best_b.m)),
      'rideM', round(ride_m), 'fare', public.transit_fare('train', ride_m), 'waitS', public.transit_wait_s('train', false),
      'rideS', ceil(public.mirror_ride_s('train', ride_m))));
  end if;

  -- A flight: the airport nearest the copy, and the one nearest the place
  select st.id, st.name, st.code, st.lng, st.lat, public.distance_m(here.lng, here.lat, st.lng, st.lat) as m into a
    from public.transit_stops st where st.kind = 'plane' order by public.distance_m(here.lng, here.lat, st.lng, st.lat) limit 1;
  select st.id, st.name, st.code, st.lng, st.lat, public.distance_m(p_to_lng, p_to_lat, st.lng, st.lat) as m into b
    from public.transit_stops st where st.kind = 'plane' order by public.distance_m(p_to_lng, p_to_lat, st.lng, st.lat) limit 1;
  if a.id is not null and b.id is not null and a.id <> b.id then
    ride_m := public.distance_m(a.lng, a.lat, b.lng, b.lat);
    opts := opts || jsonb_build_array(jsonb_build_object('kind', 'plane',
      'from', jsonb_build_object('id', a.id, 'name', a.name, 'code', a.code, 'lng', a.lng, 'lat', a.lat, 'metres', round(a.m)),
      'to', jsonb_build_object('id', b.id, 'name', b.name, 'code', b.code, 'lng', b.lng, 'lat', b.lat, 'metres', round(b.m)),
      'rideM', round(ride_m), 'fare', public.transit_fare('plane', ride_m), 'waitS', public.transit_wait_s('plane', false),
      'rideS', ceil(public.mirror_ride_s('plane', ride_m))));
  end if;
  return jsonb_build_object('ok', true, 'straightM', round(straight), 'trips', opts, 'coins', (select coins from public.profiles where id = uid));
end;
$function$;

-- Send a copy on a ride: by road to stop `p_from` (`p_path`, by `p_mode`), wait and pay, ride to `p_to` (`p_ride`: the
-- bus's road; a train runs on its line, a plane straight), then walk `p_after`.
create or replace function public.mirror_send_trip(p_n integer, p_kind text, p_path jsonb, p_mode text, p_from bigint, p_to bigint, p_ride jsonb, p_after jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  a public.transit_stops%rowtype;
  b public.transit_stops%rowtype;
  r jsonb;
  pts integer;
  i integer;
  after_m double precision := 0;
  straight double precision;
  ride jsonb;
  ride_m double precision; -- the way it rides (drawn)
  fare_m double precision; -- what the fare and the time are worked out on (as for a hunter)
  fare integer;
  last_lng double precision;
  last_lat double precision;
  until timestamptz;
  secs double precision;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if p_mode not in ('walk', 'bicycle', 'motorbike', 'car') or p_kind not in ('bus', 'train', 'plane') then
    raise exception 'Unknown travel mode';
  end if;
  select * into a from public.transit_stops where id = p_from and kind = p_kind;
  select * into b from public.transit_stops where id = p_to and kind = p_kind;
  if a.id is null or b.id is null then
    return jsonb_build_object('ok', false, 'reason', case when p_kind = 'plane' then 'airport' else 'stop' end);
  end if;
  if a.id = b.id then
    return jsonb_build_object('ok', false, 'reason', case when p_kind = 'plane' then 'same_airport' else 'route' end);
  end if;
  straight := public.distance_m(a.lng, a.lat, b.lng, b.lat);
  if (p_kind = 'train' and a.line_id is distinct from b.line_id)
     or (p_kind = 'bus' and (straight < 150 or (straight > public.bus_range_m() and not (a.park and b.park and straight <= 1500000)))) then
    return jsonb_build_object('ok', false, 'reason', 'route');
  end if;
  -- The walk from the last stop: a fair way, starting there
  if jsonb_typeof(p_after) <> 'array' or jsonb_typeof(p_path) <> 'array' then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;
  pts := jsonb_array_length(p_after);
  if pts < 2 or pts > 4000 then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;
  for i in 0 .. pts - 1 loop
    if jsonb_typeof(p_after -> i -> 0) <> 'number' or jsonb_typeof(p_after -> i -> 1) <> 'number'
       or (p_after -> i ->> 0)::double precision not between -180 and 180 or (p_after -> i ->> 1)::double precision not between -85 and 85 then
      return jsonb_build_object('ok', false, 'reason', 'path');
    end if;
  end loop;
  after_m := public.mirror_path_m(p_after);
  if public.distance_m(b.lng, b.lat, (p_after -> 0 ->> 0)::double precision, (p_after -> 0 ->> 1)::double precision) > 400 then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;
  after_m := after_m + public.distance_m(b.lng, b.lat, (p_after -> 0 ->> 0)::double precision, (p_after -> 0 ->> 1)::double precision);
  -- The road to the first stop ends there
  pts := jsonb_array_length(p_path);
  if pts < 2 then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;
  last_lng := (p_path -> (pts - 1) ->> 0)::double precision;
  last_lat := (p_path -> (pts - 1) ->> 1)::double precision;
  if last_lng is null or last_lat is null or public.distance_m(a.lng, a.lat, last_lng, last_lat) > 400 then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;

  -- The ride's way
  if p_kind = 'train' then
    ride := public.mirror_line_slice(a.line_id, a.along_m, b.along_m);
    fare_m := abs(b.along_m - a.along_m);
  elsif p_kind = 'bus' and jsonb_typeof(p_ride) = 'array' and jsonb_array_length(p_ride) between 2 and 4000
        and public.distance_m(a.lng, a.lat, (p_ride -> 0 ->> 0)::double precision, (p_ride -> 0 ->> 1)::double precision) <= 400
        and public.distance_m(b.lng, b.lat, (p_ride -> -1 ->> 0)::double precision, (p_ride -> -1 ->> 1)::double precision) <= 400 then
    ride := p_ride;
  end if;
  ride := jsonb_build_array(jsonb_build_array(a.lng, a.lat)) || coalesce(ride, '[]'::jsonb) || jsonb_build_array(jsonb_build_array(b.lng, b.lat));
  ride_m := greatest(public.mirror_path_m(ride), 1);
  if p_kind = 'bus' then
    fare_m := greatest(ride_m, straight);
  elsif p_kind = 'plane' then
    fare_m := straight;
  end if;
  fare := public.transit_fare(p_kind, fare_m);

  r := public.mirror_send(p_n, p_path, p_mode);
  if not coalesce((r ->> 'ok')::boolean, false) then
    return r;
  end if;
  update public.mirror_copies
     set plan = jsonb_build_array(
           jsonb_build_object('k', 'checkin', 'mode', p_kind, 'lng', a.lng, 'lat', a.lat, 'fare', fare, 'from', a.name, 'to', b.name),
           jsonb_build_object('k', 'ride', 'mode', p_kind, 'path', ride, 'm', ride_m, 'mps', ride_m / public.mirror_ride_s(p_kind, fare_m), 'to', b.name),
           jsonb_build_object('k', 'walk', 'path', jsonb_build_array(jsonb_build_array(b.lng, b.lat)) || p_after, 'm', after_m))
   where user_id = uid and n = p_n
   returning mirror_copies.until into until;
  secs := (r ->> 'seconds')::double precision + public.transit_wait_s(p_kind, false) + public.mirror_ride_s(p_kind, fare_m) + after_m / public.base_speed('walk');
  return r || jsonb_build_object('trip', p_kind, 'fly', p_kind = 'plane', 'from', a.name, 'to', b.name, 'fare', fare,
    'seconds', ceil(secs), 'reaches', secs <= greatest(0, extract(epoch from until - now())));
end;
$function$;

-- The flight-only ones (the phones from before this): the same, through the new ones
create or replace function public.mirror_send_fly(p_n integer, p_path jsonb, p_mode text, p_from bigint, p_to bigint, p_after jsonb)
 returns jsonb
 language sql
 security definer
 set search_path to ''
as $function$
  select public.mirror_send_trip(p_n, 'plane', p_path, p_mode, p_from, p_to, null, p_after);
$function$;

do $patch$
declare
  d text := pg_get_functiondef('public.mirror_flight(integer,double precision,double precision)'::regprocedure);
  was text := $q$ceil(flight_m / public.mirror_speed('plane'))$q$;
begin
  if position(was in d) > 0 then
    execute replace(d, was, $q$ceil(public.mirror_ride_s('plane', flight_m))$q$);
  end if;
end;
$patch$;

revoke execute on function public.mirror_line_slice(text, double precision, double precision) from public, anon, authenticated;
revoke execute on function public.mirror_trips(integer, double precision, double precision) from public, anon;
revoke execute on function public.mirror_send_trip(integer, text, jsonb, text, bigint, bigint, jsonb, jsonb) from public, anon;
revoke execute on function public.mirror_send_fly(integer, jsonb, text, bigint, bigint, jsonb) from public, anon;
grant execute on function public.mirror_trips(integer, double precision, double precision) to authenticated;
grant execute on function public.mirror_send_trip(integer, text, jsonb, text, bigint, bigint, jsonb, jsonb) to authenticated;
grant execute on function public.mirror_send_fly(integer, jsonb, text, bigint, bigint, jsonb) to authenticated;

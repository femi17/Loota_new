-- Mirror copies can fly (owner, 22 Dec 2026: "what if the location I sent my copy too is another country or state?
-- They should be able to use the travel plan, like plane"). A copy sent far goes by road to the airport nearest it (on
-- foot or on one of the hunter's free vehicles, which it leaves parked there), checks in (the ticket from the hunter's
-- coins at the game's own fare; with too few coins it waits at the airport), flies to the airport nearest the place at
-- the game's plane speed, and walks on from there. Energy, rests and the distance travelled count on the ground legs;
-- the flight costs no energy. A copy in the air can't be become, re-sent, seen by others or challenged.
--
-- The trip is a queue of legs after the one it's on (plan): {k:'checkin'}, {k:'fly'}, {k:'walk'}; mirror_next_leg starts
-- the next one at the moment the last one ended (worked out in mirror_settle).

alter table public.mirror_copies add column if not exists plan jsonb;
alter table public.mirror_copies drop constraint if exists mirror_copies_mode_check;
alter table public.mirror_copies add constraint mirror_copies_mode_check check (mode in ('walk', 'bicycle', 'motorbike', 'car', 'plane'));
alter table public.mirror_copies drop constraint if exists mirror_copies_state_check;
alter table public.mirror_copies add constraint mirror_copies_state_check check (state in ('go', 'rest', 'fuel', 'stuck', 'checkin'));

-- A copy's pace and its energy a metre, the plane included (base_speed and energy_per_m know only the ground modes).
create or replace function public.mirror_speed(p_mode text) returns double precision language sql immutable set search_path = '' as $$
  select case when p_mode = 'plane' then public.transit_speed('plane') else public.base_speed(p_mode) end;
$$;
create or replace function public.mirror_epm(p_mode text) returns double precision language sql immutable set search_path = '' as $$
  select case when p_mode = 'plane' then 0 else public.energy_per_m(p_mode) end;
$$;

create or replace function public.mirror_gone_m(c public.mirror_copies)
 returns double precision
 language sql
 stable
 set search_path to ''
as $function$
  select case when c.state = 'go'
    then least(c.path_m, greatest(c.leg_end_m, c.gone_m),
               c.gone_m + public.mirror_speed(c.mode) * greatest(0, extract(epoch from least(now(), c.until) - c.departed_at)))
    else c.gone_m end;
$function$;

-- The next leg of a copy's trip, from `p_at` (when the last one ended).
create or replace function public.mirror_next_leg(p_uid uuid, p_n integer, p_at timestamptz)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  c public.mirror_copies%rowtype;
  leg jsonb;
  fare integer;
  purse bigint;
begin
  select * into c from public.mirror_copies where user_id = p_uid and n = p_n for update;
  if c.plan is null or jsonb_array_length(c.plan) = 0 then
    return;
  end if;
  leg := c.plan -> 0;
  if leg ->> 'k' = 'checkin' then
    -- At the airport: what it rode there stays parked outside; the ticket, from the hunter's coins
    if c.mode in ('bicycle', 'motorbike', 'car') then
      update public.player_vehicles
         set in_use = false, stranded_at = p_at, lng = (leg ->> 'lng')::double precision, lat = (leg ->> 'lat')::double precision
       where user_id = p_uid and kind = c.mode;
    end if;
    update public.mirror_copies
       set mode = 'walk', path = jsonb_build_array(jsonb_build_array(leg -> 'lng', leg -> 'lat')), path_m = 0, gone_m = 0, leg_end_m = 0,
           departed_at = p_at, settled_at = p_at
     where user_id = p_uid and n = p_n;
    fare := coalesce((leg ->> 'fare')::integer, 0);
    select coins into purse from public.profiles where id = p_uid;
    if coalesce(purse, 0) >= fare then
      if fare > 0 then
        perform public.apply_coin_change(p_uid, -fare, 'spend', 'Plane ticket for your Mirror copy to ' || coalesce(leg ->> 'to', 'another airport'), null);
      end if;
      update public.mirror_copies
         set state = 'checkin', state_until = p_at + make_interval(secs => public.transit_wait_s('plane', false)),
             note = 'fare:' || fare, coins_used = coins_used + fare, plan = plan - 0
       where user_id = p_uid and n = p_n;
    else
      update public.mirror_copies set state = 'stuck', state_until = null, note = 'fare' where user_id = p_uid and n = p_n;
    end if;
  elsif leg ->> 'k' = 'fly' then
    update public.mirror_copies
       set mode = 'plane', path = leg -> 'path', path_m = (leg ->> 'm')::double precision, gone_m = 0, leg_end_m = (leg ->> 'm')::double precision,
           departed_at = p_at, settled_at = p_at, state = 'go', state_until = null, note = 'flying', plan = plan - 0
     where user_id = p_uid and n = p_n;
  else
    update public.mirror_copies
       set mode = 'walk', path = leg -> 'path', path_m = (leg ->> 'm')::double precision, gone_m = 0, leg_end_m = 0,
           departed_at = p_at, settled_at = p_at, state = 'go', state_until = null, note = 'landed', plan = plan - 0
     where user_id = p_uid and n = p_n;
  end if;
end;
$function$;
revoke execute on function public.mirror_next_leg(uuid, integer, timestamptz) from public, anon, authenticated;

-- What the hunter's copies did since last asked, paid for, and what each does next (now with trips of several legs).
create or replace function public.mirror_settle(p_uid uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  c public.mirror_copies%rowtype;
  t1 timestamptz;
  t_end timestamptz;
  newgone double precision;
  moved double precision;
  gave double precision;
  e double precision;
  e_used double precision := 0;
  f double precision;
  avail double precision;
  k integer;
  guard integer;
  litres integer;
  purse bigint;
  epm double precision;
  fpk double precision;
begin
  select energy into e from public.player_positions where user_id = p_uid for update;
  if e is null then
    return;
  end if;

  -- 1. What each did since it was last settled (a trip's next leg starts the moment the last one ended)
  for c in
    select * from public.mirror_copies
     where user_id = p_uid and ended_at is null and shattered_at is null and until > now() - interval '1 hour'
     order by n for update
  loop
    guard := 0;
    loop
      guard := guard + 1;
      exit when guard > 8;
      t1 := least(now(), c.until);
      exit when t1 <= c.settled_at;
      if c.state = 'go' then
        t_end := null;
        if c.plan is not null and jsonb_array_length(c.plan) > 0 and c.leg_end_m >= c.path_m - 0.5 then
          t_end := c.departed_at + make_interval(secs => greatest(0, c.path_m - c.gone_m) / public.mirror_speed(c.mode));
          if t_end > t1 then
            t_end := null;
          end if;
        end if;
        newgone := case when t_end is null then public.mirror_gone_m(c) else c.path_m end;
        moved := greatest(0, newgone - c.gone_m);
        e_used := e_used + moved * public.mirror_epm(c.mode);
        if moved > 0 and c.mode in ('motorbike', 'car') then
          update public.player_vehicles set fuel = greatest(0, fuel - moved / 1000 * public.fuel_per_km(c.mode)) where user_id = p_uid and kind = c.mode;
        end if;
        update public.mirror_copies
           set gone_m = newgone, departed_at = coalesce(t_end, t1), settled_at = coalesce(t_end, t1),
               energy_used = energy_used + moved * public.mirror_epm(c.mode), travelled_m = travelled_m + moved
         where user_id = p_uid and n = c.n;
        if t_end is null then
          exit;
        end if;
        perform public.mirror_next_leg(p_uid, c.n, t_end);
        select * into c from public.mirror_copies where user_id = p_uid and n = c.n;
      elsif c.state = 'rest' then
        gave := public.rest_regen() * greatest(0, extract(epoch from least(t1, c.state_until) - c.settled_at));
        e_used := e_used - gave;
        update public.mirror_copies
           set energy_used = energy_used - gave, settled_at = t1, departed_at = t1,
               state = case when t1 >= c.state_until then 'go' else 'rest' end,
               note = case when t1 >= c.state_until then 'rested' else note end
         where user_id = p_uid and n = c.n;
        exit;
      elsif c.state = 'fuel' then
        update public.mirror_copies
           set settled_at = t1, departed_at = t1, state = case when t1 >= c.state_until then 'go' else 'fuel' end
         where user_id = p_uid and n = c.n;
        exit;
      elsif c.state = 'checkin' then
        if t1 < c.state_until then
          update public.mirror_copies set settled_at = t1, departed_at = t1 where user_id = p_uid and n = c.n;
          exit;
        end if;
        perform public.mirror_next_leg(p_uid, c.n, c.state_until); -- (boarding: the flight leaves when check-in ends)
        select * into c from public.mirror_copies where user_id = p_uid and n = c.n;
      else
        update public.mirror_copies set settled_at = t1, departed_at = t1 where user_id = p_uid and n = c.n;
        if c.note = 'fare' then
          perform public.mirror_next_leg(p_uid, c.n, t1); -- (waiting at the airport for coins: tries again)
        end if;
        exit;
      end if;
    end loop;
  end loop;
  if e_used <> 0 then
    e := least(100, greatest(0, e - e_used));
    perform set_config('loota.energy_set', 'on', true);
    update public.player_positions set energy = e where user_id = p_uid; -- (updated_at untouched: the rest since is still counted)
  end if;

  -- 2. What each copy still on its way does next: fuel, a rest, or the next stretch (what's left shared between the
  --    copies on the ground; a plane just flies)
  update public.mirror_copies set leg_end_m = path_m
   where user_id = p_uid and ended_at is null and shattered_at is null and until > now() and state = 'go' and mode = 'plane';
  select count(*) into k from public.mirror_copies
   where user_id = p_uid and ended_at is null and shattered_at is null and until > now() and state in ('go', 'stuck') and mode <> 'plane'
     and gone_m < path_m - 0.5;
  avail := greatest(0, e - 20) / greatest(k, 1);
  for c in
    select * from public.mirror_copies
     where user_id = p_uid and ended_at is null and shattered_at is null and until > now() and state in ('go', 'stuck') and mode <> 'plane'
       and gone_m < path_m - 0.5
     order by n for update
  loop
    epm := public.mirror_epm(c.mode);
    fpk := case when c.mode in ('motorbike', 'car') then public.fuel_per_km(c.mode) else 0 end;
    f := null;
    if fpk > 0 then
      select fuel into f from public.player_vehicles where user_id = p_uid and kind = c.mode;
      f := coalesce(f, 0);
    end if;
    -- The tank's low: a roadside seller fills it, from the hunter's coins
    if fpk > 0 and f < 5.5 then
      litres := ceil(100 - f - 0.001);
      select coins into purse from public.profiles where id = p_uid;
      if coalesce(purse, 0) >= 2 * litres then
        perform public.apply_coin_change(p_uid, -2 * litres, 'spend', 'Fuel for your Mirror copy''s ' || c.mode, null);
        update public.player_vehicles set fuel = 100 where user_id = p_uid and kind = c.mode;
        update public.mirror_copies
           set state = 'fuel', state_until = now() + interval '20 seconds', coins_used = coins_used + 2 * litres,
               note = 'fuel:' || (2 * litres), leg_end_m = gone_m, departed_at = now()
         where user_id = p_uid and n = c.n;
      elsif c.state <> 'stuck' then
        update public.mirror_copies set state = 'stuck', note = 'coins', leg_end_m = gone_m where user_id = p_uid and n = c.n;
      end if;
      continue;
    end if;
    -- Tired: it sits down until the energy's back to 70
    if e <= 22 then
      update public.mirror_copies
         set state = 'rest', state_until = now() + make_interval(secs => greatest(15, (70 - e) / public.rest_regen())),
             note = 'rest', leg_end_m = gone_m, departed_at = now()
       where user_id = p_uid and n = c.n;
      continue;
    end if;
    update public.mirror_copies
       set state = 'go', note = case when c.state = 'stuck' then null else note end, departed_at = case when c.state = 'stuck' then now() else departed_at end,
           leg_end_m = least(path_m, gone_m + case when epm > 0 then avail / epm else path_m end,
                             case when fpk > 0 then gone_m + greatest(0, f - 5) / (fpk / 1000) else path_m end)
     where user_id = p_uid and n = c.n;
  end loop;
end;
$function$;
revoke execute on function public.mirror_settle(uuid) from public, anon, authenticated;

create or replace function public.mirror_state()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  until timestamptz;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select max(c.until) into until from public.mirror_copies c where c.user_id = uid and c.ended_at is null and c.until > now() - interval '3 minutes';
  if until is null then
    return jsonb_build_object('ok', true, 'active', false);
  end if;
  perform public.mirror_settle(uid);
  return jsonb_build_object('ok', true, 'active', true, 'until', until, 'now', now(),
    'copies', coalesce((
      select jsonb_agg(jsonb_build_object('n', c.n, 'path', c.path, 'pathM', c.path_m, 'mode', c.mode, 'departedAt', c.departed_at,
               'speed', public.mirror_speed(c.mode), 'shattered', c.shattered_at is not null, 'lng', m.lng, 'lat', m.lat, 'arrived', m.arrived,
               'goneM', c.gone_m, 'legEndM', c.leg_end_m, 'state', c.state, 'stateUntil', c.state_until, 'note', c.note,
               'energyUsed', round(c.energy_used::numeric, 2), 'coinsUsed', c.coins_used, 'travelledM', round(c.travelled_m::numeric),
               -- the legs still to come (without their ways), e.g. [{k:'fly', to:'Nnamdi Azikiwe…'}, {k:'walk'}]
               'trip', (select jsonb_agg(jsonb_build_object('k', l ->> 'k', 'to', l ->> 'to', 'fare', l -> 'fare')) from jsonb_array_elements(c.plan) l))
               order by c.n)
        from public.mirror_copies c cross join lateral public.mirror_pos(c) m
       where c.user_id = uid and c.ended_at is null), '[]'::jsonb),
    'vehicles', coalesce((
      select jsonb_agg(jsonb_build_object('kind', v.kind, 'fuel', round(v.fuel::numeric, 1), 'why',
               case when v.in_use then 'with_you'
                    when exists (select 1 from public.mirror_copies c where c.user_id = uid and c.mode = v.kind and c.ended_at is null and c.shattered_at is null and c.until > now()) then 'with_copy'
                    when v.impounded_at is not null then 'impounded'
                    when v.recovery_ready_at is not null and v.recovery_ready_at > now() then 'recovering'
                    when v.broken_at is not null then 'broken'
                    when v.kind <> 'bicycle' and v.tyre <= 0 then 'flat'
                    when v.stranded_at is not null then 'stranded' end))
        from public.player_vehicles v where v.user_id = uid), '[]'::jsonb),
    'energy', (select round(energy::numeric, 1) from public.player_positions where user_id = uid),
    'coins', (select coins from public.profiles where id = uid));
end;
$function$;

-- Send a copy on its way: `p_path` from where it stands (the road route the phone found), by `p_mode`. Nothing is paid
-- now: it spends as it goes (mirror_settle). Not while it's checking in or in the air.
create or replace function public.mirror_send(p_n integer, p_path jsonb, p_mode text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  c public.mirror_copies%rowtype;
  here record;
  v public.player_vehicles%rowtype;
  pts integer;
  i integer;
  total double precision := 0;
  gap double precision;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if p_mode not in ('walk', 'bicycle', 'motorbike', 'car') then
    raise exception 'Unknown travel mode';
  end if;
  if jsonb_typeof(p_path) <> 'array' then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;
  pts := jsonb_array_length(p_path);
  if pts < 2 or pts > 4000 then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;
  for i in 0 .. pts - 1 loop
    if jsonb_typeof(p_path -> i -> 0) <> 'number' or jsonb_typeof(p_path -> i -> 1) <> 'number'
       or (p_path -> i ->> 0)::double precision not between -180 and 180 or (p_path -> i ->> 1)::double precision not between -85 and 85 then
      return jsonb_build_object('ok', false, 'reason', 'path');
    end if;
    if i > 0 then
      total := total + public.distance_m((p_path -> (i - 1) ->> 0)::double precision, (p_path -> (i - 1) ->> 1)::double precision,
                                         (p_path -> i ->> 0)::double precision, (p_path -> i ->> 1)::double precision);
    end if;
  end loop;

  perform public.mirror_settle(uid); -- (what it went so far, paid for)
  select * into c from public.mirror_copies where user_id = uid and n = p_n for update;
  if c.user_id is null or c.ended_at is not null or c.until <= now() then
    return jsonb_build_object('ok', false, 'reason', 'no_mirror');
  end if;
  if c.shattered_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'shattered');
  end if;
  if c.mode = 'plane' then
    return jsonb_build_object('ok', false, 'reason', 'flying');
  end if;
  if c.state = 'checkin' then
    return jsonb_build_object('ok', false, 'reason', 'checkin');
  end if;
  select * into here from public.mirror_pos(c);
  -- It goes on while the phone finds the way: a start a few seconds' travel off is joined from where it really is
  gap := public.distance_m(here.lng, here.lat, (p_path -> 0 ->> 0)::double precision, (p_path -> 0 ->> 1)::double precision);
  if gap > 80 + public.mirror_speed(c.mode) * 8 then
    return jsonb_build_object('ok', false, 'reason', 'start', 'lng', here.lng, 'lat', here.lat);
  end if;
  if gap > 1 then
    p_path := jsonb_build_array(jsonb_build_array(here.lng, here.lat)) || p_path;
    total := total + gap;
  end if;

  if p_mode <> 'walk' then
    select * into v from public.player_vehicles where user_id = uid and kind = p_mode;
    if v.id is null then
      return jsonb_build_object('ok', false, 'reason', 'no_vehicle');
    end if;
    if v.in_use then
      return jsonb_build_object('ok', false, 'reason', 'with_you');
    end if;
    if exists (select 1 from public.mirror_copies o where o.user_id = uid and o.n <> p_n and o.mode = p_mode and o.ended_at is null and o.shattered_at is null and o.until > now()) then
      return jsonb_build_object('ok', false, 'reason', 'with_copy');
    end if;
    -- (an empty tank in the pocket is fine: the copy buys fuel on its way; one parked somewhere is not with them)
    if v.impounded_at is not null or (v.recovery_ready_at is not null and v.recovery_ready_at > now()) or v.broken_at is not null
       or (v.kind <> 'bicycle' and v.tyre <= 0) or v.stranded_at is not null then
      return jsonb_build_object('ok', false, 'reason', 'vehicle_out');
    end if;
  end if;

  update public.mirror_copies
     set path = p_path, path_m = total, mode = p_mode, departed_at = now(), gone_m = 0, leg_end_m = 0,
         state = 'go', state_until = null, settled_at = now(), note = null, plan = null
   where user_id = uid and n = p_n;
  perform public.mirror_settle(uid); -- its first stretch (or a rest, or fuel, straight away)
  select * into c from public.mirror_copies where user_id = uid and n = p_n;
  return jsonb_build_object('ok', true, 'n', p_n, 'pathM', round(total), 'mode', p_mode, 'speed', public.base_speed(p_mode),
    'seconds', ceil(total / public.base_speed(p_mode)), 'reaches', total <= public.base_speed(p_mode) * greatest(0, extract(epoch from c.until - now())) + 0.5,
    'state', c.state, 'note', c.note);
end;
$function$;

-- A flight for copy `p_n` to a far place: the airport nearest the copy, the one nearest the place, the fare and times.
create or replace function public.mirror_flight(p_n integer, p_to_lng double precision, p_to_lat double precision)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  c public.mirror_copies%rowtype;
  here record;
  a record;
  b record;
  flight_m double precision;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select * into c from public.mirror_copies where user_id = uid and n = p_n;
  if c.user_id is null or c.ended_at is not null or c.until <= now() then
    return jsonb_build_object('ok', false, 'reason', 'no_mirror');
  end if;
  select * into here from public.mirror_pos(c);
  select s.id, s.name, s.code, s.lng, s.lat, public.distance_m(here.lng, here.lat, s.lng, s.lat) as m into a
    from public.transit_stops s where s.kind = 'plane' order by public.distance_m(here.lng, here.lat, s.lng, s.lat) limit 1;
  select s.id, s.name, s.code, s.lng, s.lat, public.distance_m(p_to_lng, p_to_lat, s.lng, s.lat) as m into b
    from public.transit_stops s where s.kind = 'plane' order by public.distance_m(p_to_lng, p_to_lat, s.lng, s.lat) limit 1;
  if a.id is null or b.id is null then
    return jsonb_build_object('ok', false, 'reason', 'airport');
  end if;
  if a.id = b.id then
    return jsonb_build_object('ok', false, 'reason', 'same_airport');
  end if;
  flight_m := public.distance_m(a.lng, a.lat, b.lng, b.lat);
  return jsonb_build_object('ok', true,
    'from', jsonb_build_object('id', a.id, 'name', a.name, 'code', a.code, 'lng', a.lng, 'lat', a.lat, 'metres', round(a.m)),
    'to', jsonb_build_object('id', b.id, 'name', b.name, 'code', b.code, 'lng', b.lng, 'lat', b.lat, 'metres', round(b.m)),
    'flightM', round(flight_m), 'fare', public.transit_fare('plane', flight_m),
    'checkinS', public.transit_wait_s('plane', false), 'flyS', ceil(flight_m / public.mirror_speed('plane')),
    'coins', (select coins from public.profiles where id = uid));
end;
$function$;

-- Send a copy far: by road to airport `p_from` (`p_path`, by `p_mode`), check in, fly to `p_to`, then walk `p_after`.
create or replace function public.mirror_send_fly(p_n integer, p_path jsonb, p_mode text, p_from bigint, p_to bigint, p_after jsonb)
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
  flight_m double precision;
  last_lng double precision;
  last_lat double precision;
  until timestamptz;
  secs double precision;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if p_mode not in ('walk', 'bicycle', 'motorbike', 'car') then
    raise exception 'Unknown travel mode';
  end if;
  select * into a from public.transit_stops where id = p_from and kind = 'plane';
  select * into b from public.transit_stops where id = p_to and kind = 'plane';
  if a.id is null or b.id is null then
    return jsonb_build_object('ok', false, 'reason', 'airport');
  end if;
  if a.id = b.id then
    return jsonb_build_object('ok', false, 'reason', 'same_airport');
  end if;
  -- The walk from the arrival airport: a fair way, starting there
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
    if i > 0 then
      after_m := after_m + public.distance_m((p_after -> (i - 1) ->> 0)::double precision, (p_after -> (i - 1) ->> 1)::double precision,
                                             (p_after -> i ->> 0)::double precision, (p_after -> i ->> 1)::double precision);
    end if;
  end loop;
  if public.distance_m(b.lng, b.lat, (p_after -> 0 ->> 0)::double precision, (p_after -> 0 ->> 1)::double precision) > 400 then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;
  after_m := after_m + public.distance_m(b.lng, b.lat, (p_after -> 0 ->> 0)::double precision, (p_after -> 0 ->> 1)::double precision);
  -- The road to the departure airport ends there
  pts := jsonb_array_length(p_path);
  if pts < 2 then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;
  last_lng := (p_path -> (pts - 1) ->> 0)::double precision;
  last_lat := (p_path -> (pts - 1) ->> 1)::double precision;
  if last_lng is null or last_lat is null or public.distance_m(a.lng, a.lat, last_lng, last_lat) > 400 then
    return jsonb_build_object('ok', false, 'reason', 'path');
  end if;

  r := public.mirror_send(p_n, p_path, p_mode);
  if not coalesce((r ->> 'ok')::boolean, false) then
    return r;
  end if;
  flight_m := public.distance_m(a.lng, a.lat, b.lng, b.lat);
  update public.mirror_copies
     set plan = jsonb_build_array(
           jsonb_build_object('k', 'checkin', 'lng', a.lng, 'lat', a.lat, 'fare', public.transit_fare('plane', flight_m), 'from', a.name, 'to', b.name),
           jsonb_build_object('k', 'fly', 'path', jsonb_build_array(jsonb_build_array(a.lng, a.lat), jsonb_build_array(b.lng, b.lat)), 'm', flight_m, 'to', b.name),
           jsonb_build_object('k', 'walk', 'path', jsonb_build_array(jsonb_build_array(b.lng, b.lat)) || p_after, 'm', after_m))
   where user_id = uid and n = p_n
   returning mirror_copies.until into until;
  secs := (r ->> 'seconds')::double precision + public.transit_wait_s('plane', false) + flight_m / public.mirror_speed('plane') + after_m / public.base_speed('walk');
  return r || jsonb_build_object('fly', true, 'from', a.name, 'to', b.name, 'fare', public.transit_fare('plane', flight_m),
    'seconds', ceil(secs), 'reaches', secs <= greatest(0, extract(epoch from until - now())));
end;
$function$;

-- Become / keep: not a copy in the air; the body left behind starts with no trip.
do $$
declare
  f text;
  d text;
  swaps text[][] := array[
    array['public.mirror_swap(uuid,integer,double precision,double precision,boolean)',
          E'  select * into here from public.mirror_pos(c);\n',
          E'  if c.mode = ''plane'' then\n    return jsonb_build_object(''ok'', false, ''reason'', ''flying'');\n  end if;\n  select * into here from public.mirror_pos(c);\n'],
    array['public.mirror_swap(uuid,integer,double precision,double precision,boolean)',
          $q$gone_m = 0, leg_end_m = 0, travelled_m = 0, state = 'go'$q$,
          $q$gone_m = 0, leg_end_m = 0, travelled_m = 0, plan = null, state = 'go'$q$],
    array['public.use_wonder(uuid,double precision,double precision)',
          $q$note = null, travelled_m = 0;$q$,
          $q$note = null, travelled_m = 0, plan = null;$q$],
    -- others don't see or challenge a copy in the air
    array['public.hunters_near()',
          $q$c.user_id <> uid and c.until > now() and c.ended_at is null and c.shattered_at is null$q$,
          $q$c.user_id <> uid and c.until > now() and c.ended_at is null and c.shattered_at is null and c.mode <> 'plane'$q$],
    array['public.showdown_targets()',
          $q$c.user_id <> uid and c.until > now() and c.ended_at is null and c.shattered_at is null$q$,
          $q$c.user_id <> uid and c.until > now() and c.ended_at is null and c.shattered_at is null and c.mode <> 'plane'$q$]
  ];
  i integer;
begin
  for i in 1 .. array_length(swaps, 1) loop
    f := swaps[i][1];
    d := pg_get_functiondef(f::regprocedure);
    if position(swaps[i][3] in d) > 0 then
      continue; -- (already changed)
    end if;
    if position(swaps[i][2] in d) = 0 then
      raise exception '%: text to change not found', f;
    end if;
    execute replace(d, swaps[i][2], swaps[i][3]);
  end loop;
end $$;

revoke execute on function public.mirror_swap(uuid, integer, double precision, double precision, boolean) from public, anon, authenticated;
revoke execute on function public.mirror_flight(integer, double precision, double precision) from public, anon;
revoke execute on function public.mirror_send_fly(integer, jsonb, text, bigint, bigint, jsonb) from public, anon;
grant execute on function public.mirror_flight(integer, double precision, double precision) to authenticated;
grant execute on function public.mirror_send_fly(integer, jsonb, text, bigint, bigint, jsonb) to authenticated;

-- The Mirror of Many, remade (owner, 22 Dec 2026): "2 copies plus yourself making 3… only you can give them direction";
-- 30 minutes; "You can virtually send them anywhere"; they "share the same resources… if one is using a bicycle, you
-- cannot use the bicycle again"; invisible to roadside stops; a duel on a copy: "Copy shatters, no duel"; when it ends,
-- "they decide to pick a user they want to turn to if all are not in the same location".
--
-- Each copy is a body the server walks along a route the player chose (from where it stands to where it was sent), at
-- the full pace of how it travels (walking, or one of the player's own vehicles: then the player can't ride it). Its
-- energy, or fuel, comes out of the player's when it's sent (for as far as it will get before the Mirror ends; given
-- back for the part not walked if it's sent elsewhere or the player becomes it). The player controls one body at a time
-- (their own position, as ever: keys, drops, boxes and duels all go by it); becoming a copy swaps it with the body they
-- leave, which stays standing there as a copy. Others see the copies as the hunter (hunters_near), and a duel challenge
-- on one shatters it (mirror_shatter). Road stops never meet a copy (they're the phone's, for the body it controls).

create table if not exists public.mirror_copies (
  user_id uuid not null, -- no foreign key: a deleted player's copies are simply never read again
  n smallint not null check (n between 1 and 2),
  hunt_id uuid,
  until timestamptz not null,
  -- [[lng, lat], ...]: where it set off, then the way; one point when standing
  path jsonb not null,
  path_m double precision not null default 0,
  mode text not null default 'walk' check (mode in ('walk', 'bicycle', 'motorbike', 'car')),
  departed_at timestamptz not null default now(),
  -- metres of this path already paid for in energy or fuel (given back for what isn't walked)
  charged_m double precision not null default 0,
  shattered_at timestamptz,
  ended_at timestamptz,
  primary key (user_id, n)
);
alter table public.mirror_copies enable row level security; -- read and written only through the functions below

-- A point `p_d` metres along a path (the end if it's shorter): the same as the phone works it out (mirror.ts).
create or replace function public.mirror_point(p_path jsonb, p_d double precision, out lng double precision, out lat double precision)
 language plpgsql
 immutable
 set search_path to ''
as $function$
declare
  i integer;
  b_lng double precision;
  b_lat double precision;
  seg double precision;
  left_m double precision := greatest(coalesce(p_d, 0), 0);
begin
  lng := (p_path -> 0 ->> 0)::double precision;
  lat := (p_path -> 0 ->> 1)::double precision;
  for i in 1 .. jsonb_array_length(p_path) - 1 loop
    b_lng := (p_path -> i ->> 0)::double precision;
    b_lat := (p_path -> i ->> 1)::double precision;
    seg := public.distance_m(lng, lat, b_lng, b_lat);
    if seg >= left_m then
      if seg > 0 then
        lng := lng + (b_lng - lng) * left_m / seg;
        lat := lat + (b_lat - lat) * left_m / seg;
      end if;
      return;
    end if;
    left_m := left_m - seg;
    lng := b_lng;
    lat := b_lat;
  end loop;
end;
$function$;

-- How far a copy has gone along its path now (it stops when the Mirror ends).
create or replace function public.mirror_gone_m(c public.mirror_copies)
 returns double precision
 language sql
 stable
 set search_path to ''
as $function$
  select least(c.path_m, public.base_speed(c.mode) * greatest(0, extract(epoch from least(now(), c.until) - c.departed_at)));
$function$;

-- Where a copy is now.
create or replace function public.mirror_pos(c public.mirror_copies, out lng double precision, out lat double precision, out arrived boolean)
 language plpgsql
 stable
 set search_path to ''
as $function$
declare
  d double precision := public.mirror_gone_m(c);
begin
  select m.lng, m.lat into lng, lat from public.mirror_point(c.path, d) m;
  arrived := d >= c.path_m - 0.5;
end;
$function$;

-- What a copy's way costs, per metre, in energy and in fuel (as save_position counts the player's own).
create or replace function public.mirror_give_back(p_user uuid, p_mode text, p_metres double precision)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if coalesce(p_metres, 0) <= 0 then
    return;
  end if;
  perform set_config('loota.energy_set', 'on', true);
  update public.player_positions set energy = least(100, energy + p_metres * public.energy_per_m(p_mode)) where user_id = p_user;
  if p_mode in ('motorbike', 'car') then
    update public.player_vehicles set fuel = least(100, fuel + p_metres / 1000 * public.fuel_per_km(kind)) where user_id = p_user and kind = p_mode;
  end if;
end;
$function$;

-- Using the Mirror: two copies stand where the player does, for 30 minutes (to the end of the hunt at most).
do $$
declare
  d text := pg_get_functiondef('public.use_wonder(uuid,double precision,double precision)'::regprocedure);
  old_branch text := $q$    elsif wd.wonder = 'mirror_of_many' then
      lasts := hunt_end;
      msg := me || ' broke the Mirror of Many: three of them walk the map now.';$q$;
  new_branch text := $q$    elsif wd.wonder = 'mirror_of_many' then
      -- Three bodies for 30 minutes (owner, 22 Dec 2026): two copies the holder sends anywhere, and can become
      if pos.user_id is null then
        return jsonb_build_object('ok', false, 'reason', 'position');
      end if;
      lasts := least(hunt_end, now() + interval '30 minutes');
      insert into public.mirror_copies (user_id, n, hunt_id, until, path, path_m, mode, departed_at, charged_m, shattered_at, ended_at)
      select uid, g.copy_n, hunt, lasts, jsonb_build_array(jsonb_build_array(pos.lng, pos.lat)), 0, 'walk', now(), 0, null, null
        from generate_series(1, 2) as g(copy_n)
      on conflict (user_id, n) do update
        set hunt_id = excluded.hunt_id, until = excluded.until, path = excluded.path, path_m = 0, mode = 'walk',
            departed_at = now(), charged_m = 0, shattered_at = null, ended_at = null;
      msg := me || ' broke the Mirror of Many: three of them walk the map now.';$q$;
begin
  if position(old_branch in d) = 0 then
    raise exception 'use_wonder: mirror branch not found';
  end if;
  execute replace(d, old_branch, new_branch);
end $$;

-- The player's Mirror: its end, the copies (with their ways, for the phone to walk them on the map), and which of the
-- player's vehicles a copy could take.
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
  return jsonb_build_object('ok', true, 'active', true, 'until', until, 'now', now(),
    'copies', coalesce((
      select jsonb_agg(jsonb_build_object('n', c.n, 'path', c.path, 'pathM', c.path_m, 'mode', c.mode, 'departedAt', c.departed_at,
               'speed', public.base_speed(c.mode), 'shattered', c.shattered_at is not null, 'lng', m.lng, 'lat', m.lat, 'arrived', m.arrived)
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
                    when v.stranded_at is not null then 'stranded'
                    when v.kind <> 'bicycle' and v.fuel <= 0 then 'fuel' end))
        from public.player_vehicles v where v.user_id = uid), '[]'::jsonb),
    'energy', (select round(energy::numeric, 1) from public.player_positions where user_id = uid));
end;
$function$;

-- Send a copy on its way: `p_path` from where it stands (the road route the phone found), by `p_mode`.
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
  covered double precision;
  back_m double precision;
  energy_need double precision;
  fuel_need double precision := 0;
  energy_have double precision;
  fuel_have double precision;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select * into c from public.mirror_copies where user_id = uid and n = p_n for update;
  if c.user_id is null or c.ended_at is not null or c.until <= now() then
    return jsonb_build_object('ok', false, 'reason', 'no_mirror');
  end if;
  if c.shattered_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'shattered');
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
  -- It sets off from where it stands now
  select * into here from public.mirror_pos(c);
  if public.distance_m(here.lng, here.lat, (p_path -> 0 ->> 0)::double precision, (p_path -> 0 ->> 1)::double precision) > 80 then
    return jsonb_build_object('ok', false, 'reason', 'start', 'lng', here.lng, 'lat', here.lat);
  end if;

  -- A vehicle goes with it: one of the player's own that nobody (they, or the other copy) is using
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
    if v.impounded_at is not null or (v.recovery_ready_at is not null and v.recovery_ready_at > now()) or v.broken_at is not null
       or (v.kind <> 'bicycle' and v.tyre <= 0) or v.stranded_at is not null or (v.kind <> 'bicycle' and v.fuel <= 0) then
      return jsonb_build_object('ok', false, 'reason', 'vehicle_out');
    end if;
  end if;

  -- What it costs: as far as it will get before the Mirror ends. What the old way had paid for and not used comes back.
  back_m := greatest(0, c.charged_m - public.mirror_gone_m(c));
  covered := least(total, public.base_speed(p_mode) * greatest(0, extract(epoch from c.until - now())));
  energy_need := covered * public.energy_per_m(p_mode);
  select energy into energy_have from public.player_positions where user_id = uid;
  energy_have := least(100, coalesce(energy_have, 0) + back_m * public.energy_per_m(c.mode));
  if energy_have < energy_need then
    return jsonb_build_object('ok', false, 'reason', 'energy', 'need', ceil(energy_need), 'have', floor(energy_have));
  end if;
  if p_mode in ('motorbike', 'car') then
    fuel_need := covered / 1000 * public.fuel_per_km(p_mode);
    fuel_have := v.fuel + case when c.mode = p_mode then back_m / 1000 * public.fuel_per_km(p_mode) else 0 end;
    if fuel_have < fuel_need then
      return jsonb_build_object('ok', false, 'reason', 'fuel', 'need', ceil(fuel_need), 'have', floor(fuel_have));
    end if;
  end if;
  perform public.mirror_give_back(uid, c.mode, back_m);
  if fuel_need > 0 then
    update public.player_vehicles set fuel = greatest(0, fuel - fuel_need) where user_id = uid and kind = p_mode;
  end if;
  perform set_config('loota.energy_set', 'on', true);
  update public.player_positions set energy = greatest(0, energy - energy_need) where user_id = uid;

  update public.mirror_copies
     set path = p_path, path_m = total, mode = p_mode, departed_at = now(), charged_m = covered
   where user_id = uid and n = p_n;
  return jsonb_build_object('ok', true, 'n', p_n, 'pathM', round(total), 'mode', p_mode, 'speed', public.base_speed(p_mode),
    'seconds', ceil(total / public.base_speed(p_mode)), 'reaches', total <= covered + 0.5,
    'energy', (select round(energy::numeric, 1) from public.player_positions where user_id = uid),
    'fuel', case when p_mode in ('motorbike', 'car') then (select round(fuel::numeric, 1) from public.player_vehicles where user_id = uid and kind = p_mode) end);
end;
$function$;

-- The swap: the player takes over copy `p_n` where it is; the body they leave stays there as that copy (with the
-- vehicle it was on). With `p_last`, the Mirror is over: the other copies end. Used by mirror_become and mirror_keep.
create or replace function public.mirror_swap(p_uid uuid, p_n integer, p_lng double precision, p_lat double precision, p_last boolean)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  c public.mirror_copies%rowtype;
  here record;
  saved jsonb;
  me_lng double precision;
  me_lat double precision;
  me_mode text;
begin
  select * into c from public.mirror_copies where user_id = p_uid and n = p_n for update;
  if c.user_id is null or c.ended_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'no_mirror');
  end if;
  if c.shattered_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'shattered');
  end if;
  -- Only a body that can walk away: not in hospital, fainted, on a ride, in a cell, or on a rental
  if exists (select 1 from public.hospital_visits where user_id = p_uid and left_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'hospital');
  end if;
  if exists (select 1 from public.player_positions where user_id = p_uid and fainted_at is not null) then
    return jsonb_build_object('ok', false, 'reason', 'fainted');
  end if;
  if exists (select 1 from public.transit_trips where user_id = p_uid and ended_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'trip');
  end if;
  if (public.jailed(p_uid)).id is not null then
    return jsonb_build_object('ok', false, 'reason', 'jailed');
  end if;
  if exists (select 1 from public.vehicle_rentals where user_id = p_uid and ended_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'rental');
  end if;
  -- Where the player's body is now (their last step saved first)
  if p_lng is not null and p_lat is not null then
    saved := public.save_position(p_lng, p_lat, public.current_mode(p_uid));
  end if;
  select lng, lat into me_lng, me_lat from public.player_positions where user_id = p_uid;
  me_mode := public.current_mode(p_uid);

  select * into here from public.mirror_pos(c);
  perform public.mirror_give_back(p_uid, c.mode, c.charged_m - public.mirror_gone_m(c));
  -- The vehicles change bodies with them: off the one they leave, onto the copy's
  update public.player_vehicles set in_use = false, lng = me_lng, lat = me_lat where user_id = p_uid and in_use;
  if c.mode <> 'walk' then
    update public.player_vehicles set in_use = true, stranded_at = null, lng = here.lng, lat = here.lat where user_id = p_uid and kind = c.mode;
  end if;
  update public.player_positions
     set lng = here.lng, lat = here.lat, mode = c.mode, updated_at = now(), allow_m = 0, resting_since = null, rest_rate = null
   where user_id = p_uid;
  if p_last then
    update public.mirror_copies set ended_at = now() where user_id = p_uid and ended_at is null;
  else
    update public.mirror_copies
       set path = jsonb_build_array(jsonb_build_array(me_lng, me_lat)), path_m = 0, mode = me_mode, departed_at = now(), charged_m = 0
     where user_id = p_uid and n = p_n;
  end if;
  return jsonb_build_object('ok', true, 'lng', here.lng, 'lat', here.lat, 'mode', c.mode, 'left', jsonb_build_object('lng', me_lng, 'lat', me_lat, 'mode', me_mode),
    'energy', (select round(energy::numeric, 1) from public.player_positions where user_id = p_uid));
end;
$function$;
revoke execute on function public.mirror_swap(uuid, integer, double precision, double precision, boolean) from public, anon, authenticated;
revoke execute on function public.mirror_give_back(uuid, text, double precision) from public, anon, authenticated;

-- Become one of your copies (while the Mirror lasts).
create or replace function public.mirror_become(p_n integer, p_lng double precision, p_lat double precision)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if not exists (select 1 from public.mirror_copies where user_id = uid and n = p_n and until > now() and ended_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'no_mirror');
  end if;
  return public.mirror_swap(uid, p_n, p_lng, p_lat, false);
end;
$function$;

-- The Mirror is over: which body stays (0: the one the player is; 1 or 2: that copy). Up to 3 minutes after its end.
create or replace function public.mirror_keep(p_n integer, p_lng double precision, p_lat double precision)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  until timestamptz;
  r jsonb;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select max(c.until) into until from public.mirror_copies c where c.user_id = uid and c.ended_at is null;
  if until is null or until < now() - interval '3 minutes' then
    return jsonb_build_object('ok', false, 'reason', 'no_mirror');
  end if;
  if until > now() + interval '5 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'not_over');
  end if;
  if p_n in (1, 2) then
    r := public.mirror_swap(uid, p_n, p_lng, p_lat, true);
    if not (r ->> 'ok')::boolean then
      return r;
    end if;
  end if;
  update public.mirror_copies set ended_at = now() where user_id = uid and ended_at is null;
  return coalesce(r, jsonb_build_object('ok', true));
end;
$function$;

-- A duel challenge on a copy: it was only a reflection, and it shatters (no duel, nothing lost).
create or replace function public.mirror_shatter(p_owner uuid, p_n integer)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  c public.mirror_copies%rowtype;
  here record;
  me record;
  who text;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select * into c from public.mirror_copies where user_id = p_owner and n = p_n for update;
  if c.user_id is null or c.ended_at is not null or c.shattered_at is not null or c.until <= now() then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;
  select lng, lat into me from public.player_positions where user_id = uid;
  select * into here from public.mirror_pos(c);
  if me.lng is null or public.distance_m(me.lng, me.lat, here.lng, here.lat) > 80 then
    return jsonb_build_object('ok', false, 'reason', 'far');
  end if;
  update public.mirror_copies set shattered_at = now() where user_id = p_owner and n = p_n;
  select username into who from public.profiles where id = p_owner;
  return jsonb_build_object('ok', true, 'shattered', true, 'name', who);
end;
$function$;

-- Others see the copies as the hunter (the server walks them, so they're seen wherever they are); the old copies that
-- only followed their hunter about are gone.
create or replace function public.hunters_near()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  me record;
  dlng double precision;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if not public.take_quota('hunters_near') then
    return jsonb_build_object('ok', false, 'reason', 'busy');
  end if;
  select lng, lat into me from public.player_positions where user_id = uid;
  if me.lng is null then
    return jsonb_build_object('ok', true, 'hunters', '[]'::jsonb);
  end if;
  dlng := 0.06 / greatest(cos(radians(me.lat)), 0.2);
  return jsonb_build_object('ok', true, 'hunters', coalesce((
    select jsonb_agg(h) from (
      (select jsonb_build_object('id', pp.user_id, 'name', pr.username, 'look', pr.avatar, 'lng', pp.lng, 'lat', pp.lat, 'mirrored', false) h
         from public.player_positions pp
         join public.profiles pr on pr.id = pp.user_id
        where pp.user_id <> uid and pp.updated_at > now() - interval '15 minutes'
          and pp.lat between me.lat - 0.06 and me.lat + 0.06 and pp.lng between me.lng - dlng and me.lng + dlng
          and not exists (select 1 from public.wonder_events e
                           where e.wonder = 'phantom_cloak' and e.user_id = pp.user_id and e.ends_at > now())
        limit 60)
      union all
      (select jsonb_build_object('id', c.user_id::text || ':m' || c.n, 'name', pr.username, 'look', pr.avatar, 'lng', m.lng, 'lat', m.lat, 'mirrored', true) h
         from public.mirror_copies c
         join public.profiles pr on pr.id = c.user_id
         cross join lateral public.mirror_pos(c) m
        where c.user_id <> uid and c.until > now() and c.ended_at is null and c.shattered_at is null
          and m.lat between me.lat - 0.06 and me.lat + 0.06 and m.lng between me.lng - dlng and me.lng + dlng
        limit 20)) near), '[]'::jsonb));
end;
$function$;

-- A duel's targets: a copy of a key holder within 50 m is one too (its id 'copy:<hunter>:<n>'; challenging it shatters it).
create or replace function public.showdown_targets()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
  me public.player_positions%rowtype;
  next_key integer;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  hunt := public.live_hunt_of(uid);
  select * into me from public.player_positions where user_id = uid;
  if hunt is null or me.user_id is null then
    return '[]'::jsonb;
  end if;
  next_key := public.next_real_key(hunt, (select h.keys_held from public.hunt_players h where h.hunt_id = hunt and h.user_id = uid));
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.user_id, 'name', pr.username, 'keys', public.keys_in(hunt, p.keys_held),
             'metres', round(public.distance_m(me.lng, me.lat, pp.lng, pp.lat)), 'blocked', public.showdown_blocked(hunt, p.user_id, uid),
             'safeUntil', case when p.last_key_at > now() - interval '10 minutes' then p.last_key_at + interval '10 minutes' end))
      from public.hunt_players p
      join public.profiles pr on pr.id = p.user_id
      join public.player_positions pp on pp.user_id = p.user_id
     where p.hunt_id = hunt and p.user_id <> uid and p.finished_at is null
       and public.keys_in(hunt, p.keys_held) >= 1 and public.latest_real_key(hunt, p.keys_held) = next_key
       and pp.lat between me.lat - 0.001 and me.lat + 0.001
       and public.distance_m(me.lng, me.lat, pp.lng, pp.lat) <= 50), '[]'::jsonb)
  || coalesce((
    select jsonb_agg(jsonb_build_object('id', 'copy:' || p.user_id::text || ':' || c.n, 'name', pr.username, 'keys', public.keys_in(hunt, p.keys_held),
             'metres', round(public.distance_m(me.lng, me.lat, m.lng, m.lat)), 'blocked', public.showdown_blocked(hunt, p.user_id, uid),
             'safeUntil', case when p.last_key_at > now() - interval '10 minutes' then p.last_key_at + interval '10 minutes' end))
      from public.mirror_copies c
      join public.hunt_players p on p.user_id = c.user_id and p.hunt_id = hunt
      join public.profiles pr on pr.id = p.user_id
      cross join lateral public.mirror_pos(c) m
     where c.user_id <> uid and c.until > now() and c.ended_at is null and c.shattered_at is null and p.finished_at is null
       and public.keys_in(hunt, p.keys_held) >= 1 and public.latest_real_key(hunt, p.keys_held) = next_key
       and m.lat between me.lat - 0.001 and me.lat + 0.001
       and public.distance_m(me.lng, me.lat, m.lng, m.lat) <= 50), '[]'::jsonb);
end;
$function$;

-- A vehicle a copy has taken can't be ridden by the player until the copy is done with it.
do $$
declare
  d text := pg_get_functiondef('public.start_vehicle(text,double precision,double precision,boolean)'::regprocedure);
  anchor text := $q$  select * into v from public.player_vehicles where user_id = uid and kind = p_kind;
$q$;
  added text := $q$  select * into v from public.player_vehicles where user_id = uid and kind = p_kind;
  -- With one of the player's Mirror copies (owner, 22 Dec 2026: "if one is using a bicycle, you cannot use the bicycle again")
  if v.id is not null and not p_rent and exists (select 1 from public.mirror_copies c where c.user_id = uid and c.mode = p_kind
                                                  and c.until > now() and c.ended_at is null and c.shattered_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'with_copy');
  end if;
$q$;
begin
  if position(anchor in d) = 0 then
    raise exception 'start_vehicle: anchor not found';
  end if;
  execute replace(d, anchor, added);
end $$;

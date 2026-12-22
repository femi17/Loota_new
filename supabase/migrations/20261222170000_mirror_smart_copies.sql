-- Mirror copies, as real as the hunter (owner, 22 Dec 2026): "you are calculating the fuel and energy at once to complete
-- a task. No, the energy all removes from the 1 energy, and the vehicle uses the fuel left in the vehicle … we can make
-- the copy smart, but allowing them make decision, like resting, fueling, which comes from your coin."
--
-- Nothing is paid up front any more. A copy on its way spends the hunter's one energy as it goes (and its vehicle's own
-- fuel), worked out whenever its state is read (mirror_settle). Each stretch it walks is planned only as far as what's
-- left allows (leg_end_m): with the energy down to 20 it sits down and rests until it's back to 70 (resting fills the
-- energy at the rest rate); with the tank down to 5% it buys a full tank by the roadside from the hunter's coins (the
-- game's own fuel price, 2 coins a %), or waits if there aren't enough.

alter table public.mirror_copies
  add column if not exists gone_m double precision not null default 0, -- metres along the path at departed_at
  add column if not exists leg_end_m double precision not null default 0, -- as far as it goes before it next decides
  add column if not exists state text not null default 'go',
  add column if not exists state_until timestamptz,
  add column if not exists settled_at timestamptz not null default now(),
  add column if not exists energy_used double precision not null default 0, -- (less what its rests gave back)
  add column if not exists coins_used integer not null default 0,
  add column if not exists note text;
alter table public.mirror_copies drop constraint if exists mirror_copies_state_check;
alter table public.mirror_copies add constraint mirror_copies_state_check check (state in ('go', 'rest', 'fuel', 'stuck'));

-- How far along its path a copy is now: on its way, up to where this stretch ends; resting, refuelling or waiting, still.
create or replace function public.mirror_gone_m(c public.mirror_copies)
 returns double precision
 language sql
 stable
 set search_path to ''
as $function$
  select case when c.state = 'go'
    then least(c.path_m, greatest(c.leg_end_m, c.gone_m),
               c.gone_m + public.base_speed(c.mode) * greatest(0, extract(epoch from least(now(), c.until) - c.departed_at)))
    else c.gone_m end;
$function$;

-- What the hunter's copies did since last asked, paid for, and what each does next.
create or replace function public.mirror_settle(p_uid uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  c public.mirror_copies%rowtype;
  t1 timestamptz;
  newgone double precision;
  moved double precision;
  gave double precision;
  e double precision;
  e_used double precision := 0;
  f double precision;
  avail double precision;
  k integer;
  litres integer;
  purse bigint;
  epm double precision;
  fpk double precision;
begin
  select energy into e from public.player_positions where user_id = p_uid for update;
  if e is null then
    return;
  end if;

  -- 1. What each did since it was last settled
  for c in
    select * from public.mirror_copies
     where user_id = p_uid and ended_at is null and shattered_at is null and until > now() - interval '1 hour'
     order by n for update
  loop
    t1 := least(now(), c.until);
    if t1 <= c.settled_at then
      continue;
    end if;
    if c.state = 'go' then
      newgone := public.mirror_gone_m(c);
      moved := greatest(0, newgone - c.gone_m);
      e_used := e_used + moved * public.energy_per_m(c.mode);
      if moved > 0 and c.mode in ('motorbike', 'car') then
        update public.player_vehicles set fuel = greatest(0, fuel - moved / 1000 * public.fuel_per_km(c.mode)) where user_id = p_uid and kind = c.mode;
      end if;
      update public.mirror_copies
         set gone_m = newgone, departed_at = t1, settled_at = t1, energy_used = energy_used + moved * public.energy_per_m(c.mode)
       where user_id = p_uid and n = c.n;
    elsif c.state = 'rest' then
      gave := public.rest_regen() * greatest(0, extract(epoch from least(t1, c.state_until) - c.settled_at));
      e_used := e_used - gave;
      update public.mirror_copies
         set energy_used = energy_used - gave, settled_at = t1, departed_at = t1,
             state = case when t1 >= c.state_until then 'go' else 'rest' end,
             note = case when t1 >= c.state_until then 'rested' else note end
       where user_id = p_uid and n = c.n;
    elsif c.state = 'fuel' then
      update public.mirror_copies
         set settled_at = t1, departed_at = t1, state = case when t1 >= c.state_until then 'go' else 'fuel' end
       where user_id = p_uid and n = c.n;
    else
      update public.mirror_copies set settled_at = t1, departed_at = t1 where user_id = p_uid and n = c.n;
    end if;
  end loop;
  if e_used <> 0 then
    e := least(100, greatest(0, e - e_used));
    perform set_config('loota.energy_set', 'on', true);
    update public.player_positions set energy = e where user_id = p_uid; -- (updated_at untouched: the rest since is still counted)
  end if;

  -- 2. What each copy still on its way does next: fuel, a rest, or the next stretch (what's left shared between them)
  select count(*) into k from public.mirror_copies
   where user_id = p_uid and ended_at is null and shattered_at is null and until > now() and state in ('go', 'stuck') and gone_m < path_m - 0.5;
  avail := greatest(0, e - 20) / greatest(k, 1);
  for c in
    select * from public.mirror_copies
     where user_id = p_uid and ended_at is null and shattered_at is null and until > now() and state in ('go', 'stuck') and gone_m < path_m - 0.5
     order by n for update
  loop
    epm := public.energy_per_m(c.mode);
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

-- A fresh Mirror starts its copies with a clean slate
do $$
declare
  d text := pg_get_functiondef('public.use_wonder(uuid,double precision,double precision)'::regprocedure);
  a text := $q$charged_m = 0, shattered_at = null, ended_at = null;$q$;
  b text := $q$charged_m = 0, shattered_at = null, ended_at = null, gone_m = 0, leg_end_m = 0, state = 'go', state_until = null,
            settled_at = now(), energy_used = 0, coins_used = 0, note = null;$q$;
begin
  if position(a in d) = 0 then
    raise exception 'use_wonder: mirror reset not found';
  end if;
  execute replace(d, a, b);
end $$;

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
               'speed', public.base_speed(c.mode), 'shattered', c.shattered_at is not null, 'lng', m.lng, 'lat', m.lat, 'arrived', m.arrived,
               'goneM', c.gone_m, 'legEndM', c.leg_end_m, 'state', c.state, 'stateUntil', c.state_until, 'note', c.note,
               'energyUsed', round(c.energy_used::numeric, 2), 'coinsUsed', c.coins_used)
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
-- now: it spends as it goes (mirror_settle).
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

  perform public.mirror_settle(uid); -- (what it walked so far, paid for)
  select * into c from public.mirror_copies where user_id = uid and n = p_n for update;
  if c.user_id is null or c.ended_at is not null or c.until <= now() then
    return jsonb_build_object('ok', false, 'reason', 'no_mirror');
  end if;
  if c.shattered_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'shattered');
  end if;
  select * into here from public.mirror_pos(c);
  -- It goes on while the phone finds the way: a start a few seconds' travel off is joined from where it really is
  gap := public.distance_m(here.lng, here.lat, (p_path -> 0 ->> 0)::double precision, (p_path -> 0 ->> 1)::double precision);
  if gap > 80 + public.base_speed(c.mode) * 8 then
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
    -- (an empty tank in the pocket is fine: the copy buys fuel on its way; one stranded at a roadside is not with them)
    if v.impounded_at is not null or (v.recovery_ready_at is not null and v.recovery_ready_at > now()) or v.broken_at is not null
       or (v.kind <> 'bicycle' and v.tyre <= 0) or v.stranded_at is not null then
      return jsonb_build_object('ok', false, 'reason', 'vehicle_out');
    end if;
  end if;

  update public.mirror_copies
     set path = p_path, path_m = total, mode = p_mode, departed_at = now(), gone_m = 0, leg_end_m = 0,
         state = 'go', state_until = null, settled_at = now(), note = null
   where user_id = uid and n = p_n;
  perform public.mirror_settle(uid); -- its first stretch (or a rest, or fuel, straight away)
  select * into c from public.mirror_copies where user_id = uid and n = p_n;
  return jsonb_build_object('ok', true, 'n', p_n, 'pathM', round(total), 'mode', p_mode, 'speed', public.base_speed(p_mode),
    'seconds', ceil(total / public.base_speed(p_mode)), 'reaches', total <= public.base_speed(p_mode) * greatest(0, extract(epoch from c.until - now())) + 0.5,
    'state', c.state, 'note', c.note);
end;
$function$;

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
  select * into c from public.mirror_copies where user_id = p_uid and n = p_n;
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
  -- Where the player's body is now (their last step saved first), and what the copies did meanwhile
  if p_lng is not null and p_lat is not null then
    saved := public.save_position(p_lng, p_lat, public.current_mode(p_uid));
  end if;
  perform public.mirror_settle(p_uid);
  select * into c from public.mirror_copies where user_id = p_uid and n = p_n for update;
  select lng, lat into me_lng, me_lat from public.player_positions where user_id = p_uid;
  me_mode := public.current_mode(p_uid);

  select * into here from public.mirror_pos(c);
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
       set path = jsonb_build_array(jsonb_build_array(me_lng, me_lat)), path_m = 0, mode = me_mode, departed_at = now(),
           gone_m = 0, leg_end_m = 0, state = 'go', state_until = null, settled_at = now(), note = null
     where user_id = p_uid and n = p_n;
  end if;
  return jsonb_build_object('ok', true, 'lng', here.lng, 'lat', here.lat, 'mode', c.mode, 'left', jsonb_build_object('lng', me_lng, 'lat', me_lat, 'mode', me_mode),
    'energy', (select round(energy::numeric, 1) from public.player_positions where user_id = p_uid));
end;
$function$;
revoke execute on function public.mirror_swap(uuid, integer, double precision, double precision, boolean) from public, anon, authenticated;

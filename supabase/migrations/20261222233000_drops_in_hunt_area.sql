-- Supply drops stay inside the hunt's area (owner, 22 Dec 2026: "if the hunt is within a state, the supply orb should
-- be within the state, if the hunt is nationwide, the orb should be within, if the hunt is worldwide, then the hunt
-- should be worldwide").
--
-- hunts.area_shape: the state's or country's outline, simplified, from OpenStreetMap (set when the hunt is made,
-- src/lib/area-shape.ts; for older hunts: node scripts/hunt-area-shape.mjs): {"box": [w, s, e, n], "rings": [[lng, lat,
-- lng, lat, …], …]}. A worldwide hunt has none. A drop, and a player thrown from a drop they failed, land only on a
-- road inside it.

alter table public.hunts add column if not exists area_shape jsonb;
comment on column public.hunts.area_shape is
  'The state''s or country''s outline (simplified, from OpenStreetMap): {"box": [w,s,e,n], "rings": [[lng,lat,…],…]}. Null for a worldwide hunt (or not fetched).';

-- Is the point inside the outline? (even-odd over every ring, so islands and holes count right). No outline: yes.
create or replace function public.in_area(p_shape jsonb, p_lng double precision, p_lat double precision)
 returns boolean
 language plpgsql
 immutable
 set search_path to ''
as $function$
declare
  ring jsonb;
  xs double precision[];
  n integer;
  i integer;
  j integer;
  inside boolean := false;
begin
  if p_shape is null or p_lng is null or p_lat is null then
    return true;
  end if;
  if p_lng < (p_shape -> 'box' ->> 0)::double precision or p_lat < (p_shape -> 'box' ->> 1)::double precision
     or p_lng > (p_shape -> 'box' ->> 2)::double precision or p_lat > (p_shape -> 'box' ->> 3)::double precision then
    return false;
  end if;
  for ring in select r from jsonb_array_elements(p_shape -> 'rings') r loop
    xs := array(select x::double precision from jsonb_array_elements_text(ring) x);
    n := coalesce(array_length(xs, 1), 0) / 2;
    if n < 3 then
      continue;
    end if;
    j := n;
    for i in 1 .. n loop
      if ((xs[2 * i] > p_lat) <> (xs[2 * j] > p_lat))
         and p_lng < (xs[2 * j - 1] - xs[2 * i - 1]) * (p_lat - xs[2 * i]) / (xs[2 * j] - xs[2 * i]) + xs[2 * i - 1] then
        inside := not inside;
      end if;
      j := i;
    end loop;
  end loop;
  return inside;
end;
$function$;

-- The drop's place: of the 300 roads picked at random near a key, only those inside the hunt's area.
do $patch$
declare
  def text := pg_get_functiondef('public.drop_make(uuid, text)'::regprocedure);
  was text := E'       order by random() limit 300) c\n     order by case';
  now_ text := E'       order by random() limit 300) c\n     where h.region = ''world'' or public.in_area(h.area_shape, c.lng, c.lat)\n     order by case';
begin
  if position('public.in_area(h.area_shape' in def) > 0 then
    raise notice 'drop_make: already changed';
  elsif position(was in def) = 0 then
    raise exception 'drop_make: text not found';
  else
    execute replace(def, was, now_);
  end if;
end;
$patch$;

-- Thrown from a drop (out of time): onto a road 1.5–2.5 km away, inside the hunt's area; if none is found, a spot
-- 2 km away in the first of eight directions that stays inside (or the drop's own spot).
create or replace function public.drop_throw(p_user uuid, p_drop bigint)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  d public.hunt_drops%rowtype;
  shape jsonb;
  bearing double precision := random() * 2 * pi();
  to_lng double precision;
  to_lat double precision;
  try_lng double precision;
  try_lat double precision;
  k integer;
  who text;
begin
  select * into d from public.hunt_drops where id = p_drop;
  if public.coin_saves(p_user) then
    select username into who from public.profiles where id = p_user;
    insert into public.wonder_events (wonder, user_id, username, hunt_id, message)
    values ('djinn_coin', p_user, who, d.hunt_id, who || '''s Djinn''s Coin glowed: they ran out of time at the supply drop and stood their ground!');
    select lng, lat into to_lng, to_lat from public.player_positions where user_id = p_user;
    return jsonb_build_object('lng', to_lng, 'lat', to_lat, 'saved', true);
  end if;
  select case when h.region <> 'world' then h.area_shape end into shape from public.hunts h where h.id = d.hunt_id;
  select p.street_lng, p.street_lat into to_lng, to_lat from public.places p
   where p.street_lng is not null
     and p.lat between d.lat - 0.03 and d.lat + 0.03 and p.lng between d.lng - 0.03 and d.lng + 0.03
     and public.distance_m(d.lng, d.lat, p.street_lng, p.street_lat) between 1500 and 2500
     and public.in_area(shape, p.street_lng, p.street_lat)
   order by random() limit 1;
  if to_lng is null then
    for k in 0 .. 7 loop
      try_lat := d.lat + 2000 * cos(bearing + k * pi() / 4) / 110574;
      try_lng := d.lng + 2000 * sin(bearing + k * pi() / 4) / (111320 * cos(radians(d.lat)));
      if public.in_area(shape, try_lng, try_lat) then
        to_lng := try_lng;
        to_lat := try_lat;
        exit;
      end if;
    end loop;
  end if;
  if to_lng is null then
    to_lng := d.lng;
    to_lat := d.lat;
  end if;
  update public.player_positions set lng = to_lng, lat = to_lat, updated_at = now(), resting_since = null where user_id = p_user;
  update public.player_vehicles set lng = to_lng, lat = to_lat where user_id = p_user and in_use;
  return jsonb_build_object('lng', to_lng, 'lat', to_lat, 'saved', false);
end;
$function$;

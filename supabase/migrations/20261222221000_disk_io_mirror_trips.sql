-- Disk IO (22 Dec 2026), part 2: "Who goes?" (mirror_trips) read ~37,000 pages a call (0.9 s), and transit_destinations
-- ~3,800. The train stations of one line had no index, so each nearby line read all ~6,000 train stops; and the nearest
-- airport to each end sorted every airport in the world. The answers don't change.

-- A line's stations, straight from the line (mirror_trips, transit_destinations)
create index if not exists transit_stops_line on public.transit_stops (line_id) where line_id is not null;

-- The nearest airport to each end through stops_near (widening boxes; exact), not a sort of all ~3,250 airports.
do $patch$
declare
  src text := pg_get_functiondef('public.mirror_trips(integer,double precision,double precision)'::regprocedure);
  old_a text := $o$  select st.id, st.name, st.code, st.lng, st.lat, public.distance_m(here.lng, here.lat, st.lng, st.lat) as m into a
    from public.transit_stops st where st.kind = 'plane' order by public.distance_m(here.lng, here.lat, st.lng, st.lat) limit 1;$o$;
  new_a text := $n$  s := public.stops_near('plane', here.lng, here.lat, 1) -> 0;
  select (s ->> 'id')::bigint as id, s ->> 'name' as name, s ->> 'code' as code, (s ->> 'lng')::double precision as lng,
         (s ->> 'lat')::double precision as lat, (s ->> 'metres')::double precision as m into a;$n$;
  old_b text := $o$  select st.id, st.name, st.code, st.lng, st.lat, public.distance_m(p_to_lng, p_to_lat, st.lng, st.lat) as m into b
    from public.transit_stops st where st.kind = 'plane' order by public.distance_m(p_to_lng, p_to_lat, st.lng, st.lat) limit 1;$o$;
  new_b text := $n$  s := public.stops_near('plane', p_to_lng, p_to_lat, 1) -> 0;
  select (s ->> 'id')::bigint as id, s ->> 'name' as name, s ->> 'code' as code, (s ->> 'lng')::double precision as lng,
         (s ->> 'lat')::double precision as lat, (s ->> 'metres')::double precision as m into b;$n$;
begin
  if position(new_a in src) > 0 and position(new_b in src) > 0 then
    raise notice 'mirror_trips: airports already through stops_near';
    return;
  end if;
  if position(old_a in src) = 0 or position(old_b in src) = 0 then
    raise exception 'mirror_trips: airport lookups not found';
  end if;
  execute replace(replace(src, old_a, new_a), old_b, new_b);
end
$patch$;

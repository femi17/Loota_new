-- Disk IO (22 Dec 2026): the database machine (0.5 GB RAM) was swapping ~780 pages a second, because Postgres touched
-- far more pages than it needed. Most of it came from four map lookups the game makes together (62% of all page reads):
-- the motor parks near the hunter, stops_near, transit_near and places_near. Each read every row of its kind in a big
-- box (up to 110 km) to keep a handful. The results don't change; only how much is read to find them.

-- 1. Motor parks near the hunter (GameMap refreshNear, admin actions): kind = 'bus' and park = true in a ±0.5° box. The
--    only index was (kind, lat, lng), so it read every bus stop in the box (~2,000 near Lagos) to keep the ~40 parks.
--    With park in the index it goes straight to them (it works for PostgREST's parameters too: park is a column, not
--    a partial-index condition).
create index if not exists transit_stops_park_place on public.transit_stops (park, kind, lat, lng);

-- 2. stops_near: the same widening boxes as before (the result is the same), but each step only counts how many of the
--    nearest it is sure of, without joining the line names; the names are joined once, for the stops returned. (Each
--    step used to read the whole lines table again.) "Sure" is now worked out on the exact distance, not the rounded one.
create or replace function public.stops_near(p_kind text, p_lng double precision, p_lat double precision, p_limit integer default 5)
returns jsonb
language plpgsql
stable security definer
set search_path to ''
as $function$
declare
  lim integer := greatest(1, least(p_limit, 20));
  d double precision;
  use_d double precision;
  inner_m double precision;
  sure integer;
begin
  foreach d in array array[0.02, 0.05, 0.15, 0.5, 2, 8, 30, 180]::double precision[] loop
    exit when p_kind = 'bus' and d > 0.15; -- buses: only within 0.15° (as before)
    use_d := d;
    -- Anything nearer than this is surely inside the box (its nearest edge, north-south or east-west)
    inner_m := least(d * 110574, d * 111320 * cos(radians(least(89.9, abs(p_lat) + d))));
    select count(*) filter (where x.dist <= inner_m)
      into sure
      from (
        select public.distance_m(p_lng, p_lat, st.lng, st.lat) as dist
          from public.transit_stops st
         where st.kind = p_kind
           and st.lat between p_lat - d and p_lat + d
           and st.lng between p_lng - d and p_lng + d
         order by 1
         limit lim
      ) x;
    exit when sure >= lim;
  end loop;
  -- (buses: whatever the 0.15° box holds)
  return (
    select coalesce(jsonb_agg(to_jsonb(s) - 'dist' order by s.metres, s.dist), '[]'::jsonb)
      from (
        select x.id, x.kind, x.name, x.lng, x.lat, x.line_id, x.code, x.park, x.city, x.country, x.desk_lng, x.desk_lat,
               l.name as line, round(x.dist)::int as metres, x.dist
          from (
            select st.id, st.kind, st.name, st.lng, st.lat, st.line_id, st.code, st.park, st.city, st.country, st.desk_lng, st.desk_lat,
                   public.distance_m(p_lng, p_lat, st.lng, st.lat) as dist
              from public.transit_stops st
             where st.kind = p_kind
               and st.lat between p_lat - use_d and p_lat + use_d
               and st.lng between p_lng - use_d and p_lng + use_d
             order by dist
             limit lim
          ) x
          left join public.transit_lines l on l.id = x.line_id
      ) s
  );
end;
$function$;

-- 3. places_near: it sorted every place of those kinds in a ±0.3° box (66 km; thousands of food spots in Lagos) to keep
--    a few. Now it widens from a small box, as stops_near does, and stops as soon as it is sure of the nearest; never
--    past the old ±0.3°, so the answer is the same.
create or replace function public.places_near(p_kinds text[], p_lng double precision, p_lat double precision, p_limit integer default 3)
returns jsonb
language plpgsql
stable security definer
set search_path to ''
as $function$
declare
  lim integer := greatest(1, least(p_limit, 20));
  d double precision;
  inner_m double precision;
  res jsonb := '[]'::jsonb;
  sure integer;
begin
  foreach d in array array[0.01, 0.03, 0.1, 0.3]::double precision[] loop
    inner_m := least(d * 110574, d * 111320 * cos(radians(least(89.9, abs(p_lat) + d))));
    select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'name', s.name, 'lng', s.lng, 'lat', s.lat, 'metres', round(s.dist)::int)
                              order by round(s.dist), s.dist), '[]'::jsonb),
           count(*) filter (where s.dist <= inner_m)
      into res, sure
      from (
        select p.id, p.kind, p.name, p.lng, p.lat, public.distance_m(p_lng, p_lat, p.lng, p.lat) as dist
          from public.places p
         where p.kind = any (p_kinds)
           and p.lat between p_lat - d and p_lat + d and p.lng between p_lng - d and p_lng + d
         order by dist
         limit lim
      ) s;
    if sure >= lim then
      return res;
    end if;
  end loop;
  return res; -- whatever the ±0.3° box holds (as before)
end;
$function$;

-- 4. The question refill: the library has been full since 17 Dec, yet it counted every category each minute in a fresh
--    connection. Every 10 minutes is plenty (a refill is one request, collected on the next run).
select cron.schedule('opentdb-refill', '*/10 * * * *', 'select public.opentdb_step()');

-- 5. The two policies the advisor flagged: auth.uid() once per query, not once per row.
alter policy "Players read their own Wonders" on public.player_wonders using (user_id = (select auth.uid()));
alter policy "players read their own session" on public.player_sessions using (user_id = (select auth.uid()));

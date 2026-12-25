-- Getting back on a vehicle the police left parked: from up to 60 m, not 30 (owner, 25 Dec 2026: "my bike when I was
-- arrested, I could not get close to ride it"). The bike was parked where the arrest happened, on the New Marina Road
-- ramp (a motorway in OpenStreetMap), and walkers can't use motorways, so the nearest spot on foot was 33 m away.
-- Only that one distance in start_vehicle changes; the rest of the function stays as it is.
do $do$
declare
  d text := pg_get_functiondef('public.start_vehicle(text, double precision, double precision, boolean)'::regprocedure);
  a text := 'public.distance_m(p_lng, p_lat, v.lng, v.lat) <= 30';
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then
    raise exception 'start_vehicle: expected exactly one 30 m check';
  end if;
  execute replace(d, a, 'public.distance_m(p_lng, p_lat, v.lng, v.lat) <= 60');
end;
$do$;

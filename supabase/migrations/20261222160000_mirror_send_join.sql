-- A copy goes on while the phone finds its new way: a way starting a few seconds' travel from where the copy really is
-- is joined from there (was: refused beyond 80 m, which a car-borne copy covers in half a second).
do $$
declare
  d text := pg_get_functiondef('public.mirror_send(integer,jsonb,text)'::regprocedure);
  old_check text := $q$  select * into here from public.mirror_pos(c);
  if public.distance_m(here.lng, here.lat, (p_path -> 0 ->> 0)::double precision, (p_path -> 0 ->> 1)::double precision) > 80 then
    return jsonb_build_object('ok', false, 'reason', 'start', 'lng', here.lng, 'lat', here.lat);
  end if;
$q$;
  new_check text := $q$  select * into here from public.mirror_pos(c);
  gap := public.distance_m(here.lng, here.lat, (p_path -> 0 ->> 0)::double precision, (p_path -> 0 ->> 1)::double precision);
  if gap > 80 + public.base_speed(c.mode) * 8 then
    return jsonb_build_object('ok', false, 'reason', 'start', 'lng', here.lng, 'lat', here.lat);
  end if;
  if gap > 1 then
    p_path := jsonb_build_array(jsonb_build_array(here.lng, here.lat)) || p_path;
    total := total + gap;
  end if;
$q$;
begin
  if position(old_check in d) = 0 or position(E'  fuel_have double precision;\nbegin' in d) = 0 then
    raise exception 'mirror_send: anchor not found';
  end if;
  d := replace(d, old_check, new_check);
  d := replace(d, E'  fuel_have double precision;\nbegin', E'  fuel_have double precision;\n  gap double precision;\nbegin');
  execute d;
end $$;

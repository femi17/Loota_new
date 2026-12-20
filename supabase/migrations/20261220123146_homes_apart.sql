-- No two hunters share a home (owner, 20 Dec 2026: "If multiple users chooses a random location. They should not both
-- stand in the same place"). A home is a bus stop near the place chosen; a stop another hunter already lives at (within
-- 40 m) is skipped. If every stop near is taken, the existing fallback (a random point 300-700 m away) is used.
create or replace function public.home_taken(p_lng double precision, p_lat double precision)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.profiles o
                  where o.id is distinct from auth.uid()
                    and o.home_lat between p_lat - 0.0005 and p_lat + 0.0005
                    and o.home_lng between p_lng - 0.0005 and p_lng + 0.0005
                    and public.distance_m(p_lng, p_lat, o.home_lng, o.home_lat) < 40)
$$;
revoke all on function public.home_taken(double precision, double precision) from public, anon, authenticated;

do $mig$
declare
  def text := pg_get_functiondef('public.public_spot_near(double precision,double precision)'::regprocedure);
  a text := E'between 200 and 1500\n';
  b text := E'between 200 and 3000\n';
begin
  if (length(def) - length(replace(def, a, ''))) / length(a) <> 1 then raise exception 'a match'; end if;
  if (length(def) - length(replace(def, b, ''))) / length(b) <> 1 then raise exception 'b match'; end if;
  def := replace(def, a, E'between 200 and 1500\n       and not public.home_taken(st.lng, st.lat)\n');
  def := replace(def, b, E'between 200 and 3000\n       and not public.home_taken(st.lng, st.lat)\n');
  execute def;
end
$mig$;

-- The hunters already sharing a home (Ramzy2000 and Akinkunmi02 with finger; chosen86_ with Happy) move to the nearest
-- free stop within 800 m.
-- Anyone standing on the shared spot (not moved since) goes with their home.
do $fix$
declare
  r record;
  s record;
begin
  for r in
    select pr.id, pr.home_lng, pr.home_lat from public.profiles pr
     where pr.home_lng is not null
       and pr.id in ('72d0989b-f080-43cb-8707-3394e4b0ede2', 'aaddb50e-02b4-4074-bcca-b230c28e9ccc', '6ef862fc-bd34-4d48-896f-887b2c23bb32')
     order by pr.home_set_at
  loop
    select st.lng, st.lat into s from public.transit_stops st
     where st.lat between r.home_lat - 0.008 and r.home_lat + 0.008 and st.lng between r.home_lng - 0.008 and r.home_lng + 0.008
       and public.distance_m(r.home_lng, r.home_lat, st.lng, st.lat) between 60 and 800
       and not exists (select 1 from public.profiles o where o.id <> r.id
                        and public.distance_m(st.lng, st.lat, o.home_lng, o.home_lat) < 40)
     order by public.distance_m(r.home_lng, r.home_lat, st.lng, st.lat) limit 1;
    if s.lng is null then
      raise notice 'no free stop for %', r.id;
      continue;
    end if;
    update public.player_positions set lng = s.lng, lat = s.lat
     where user_id = r.id and public.distance_m(lng, lat, r.home_lng, r.home_lat) < 5 and updated_at < now() - interval '5 minutes';
    update public.profiles set home_lng = s.lng, home_lat = s.lat where id = r.id;
  end loop;
end
$fix$;

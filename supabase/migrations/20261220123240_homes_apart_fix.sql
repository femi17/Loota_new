-- The first clean-up found no free stop within 800 m (Yaba has few bus stops, all taken). Widened to 2 km, with a
-- random point 200-500 m away when even that is full.
do $fix$
declare
  r record;
  s record;
  bearing double precision;
  metres double precision;
  nl double precision;
  nt double precision;
begin
  for r in
    select pr.id, pr.home_lng, pr.home_lat from public.profiles pr
     where pr.home_lng is not null
       and pr.id in ('72d0989b-f080-43cb-8707-3394e4b0ede2', 'aaddb50e-02b4-4074-bcca-b230c28e9ccc', '6ef862fc-bd34-4d48-896f-887b2c23bb32')
       and exists (select 1 from public.profiles o where o.id <> pr.id and public.distance_m(pr.home_lng, pr.home_lat, o.home_lng, o.home_lat) < 40)
     order by pr.home_set_at
  loop
    nl := null;
    select st.lng, st.lat into s from public.transit_stops st
     where st.lat between r.home_lat - 0.02 and r.home_lat + 0.02 and st.lng between r.home_lng - 0.02 and r.home_lng + 0.02
       and public.distance_m(r.home_lng, r.home_lat, st.lng, st.lat) between 60 and 2000
       and not exists (select 1 from public.profiles o where o.id <> r.id
                        and public.distance_m(st.lng, st.lat, o.home_lng, o.home_lat) < 40)
     order by public.distance_m(r.home_lng, r.home_lat, st.lng, st.lat) limit 1;
    if found then
      nl := s.lng; nt := s.lat;
    else
      bearing := random() * 2 * pi();
      metres := 200 + random() * 300;
      nl := r.home_lng + degrees(metres * sin(bearing) / (6371000 * cos(radians(r.home_lat))));
      nt := r.home_lat + degrees(metres * cos(bearing) / 6371000);
    end if;
    update public.player_positions set lng = nl, lat = nt
     where user_id = r.id and public.distance_m(lng, lat, r.home_lng, r.home_lat) < 5 and updated_at < now() - interval '5 minutes';
    update public.profiles set home_lng = nl, home_lat = nt where id = r.id;
  end loop;
end
$fix$;

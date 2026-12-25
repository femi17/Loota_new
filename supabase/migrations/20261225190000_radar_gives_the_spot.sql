-- The Radar gives the spot as well as the bearing (owner, 25 Dec 2026: "there should be a way to simplify it, because I
-- don even know where to move too"): the map routes the hunter there with one tap. The same thing the bearing and
-- distance already told, so nothing new is given away.
do $$
declare
  def text;
  pat text;
begin
  def := pg_get_functiondef('public.radar_ping()'::regprocedure);
  pat := $p$'bearing', round(public.bearing_deg(pos.lng, pos.lat, relic.lng, relic.lat)), 'metres', round(relic.d / 10) * 10)$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'radar_ping: relic pointer not found once';
  end if;
  def := replace(def, pat, $r$'bearing', round(public.bearing_deg(pos.lng, pos.lat, relic.lng, relic.lat)), 'metres', round(relic.d / 10) * 10,
      'lng', relic.lng, 'lat', relic.lat)$r$);
  pat := $p$'bearing', round(public.bearing_deg(pos.lng, pos.lat, spot.lng, spot.lat)), 'metres', round(spot.d / 10) * 10)$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'radar_ping: key pointer not found once';
  end if;
  execute replace(def, pat, $r$'bearing', round(public.bearing_deg(pos.lng, pos.lat, spot.lng, spot.lat)), 'metres', round(spot.d / 10) * 10,
      'lng', spot.lng, 'lat', spot.lat)$r$);
end $$;

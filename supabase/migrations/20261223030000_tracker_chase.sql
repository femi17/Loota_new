-- The Tracker's Chase (owner, 22 Dec 2026: "We do not drive ourselves so there is no way to follow the arrow. There
-- should be a button we click, so it starts moving towards their location, then it reroutes if they change till we get
-- to 50m where we can do a showdown"): tracker_scan sends where each key holder is at any distance (was: only within
-- 300 m), for the game to route the chaser to them. The holder is still warned within 5 km (showdown_mine's tracked).
do $$
declare
  def text := pg_get_functiondef('public.tracker_scan'::regproc);
  old text := $o$'lng', case when dd.d <= 300 then pp.lng end, 'lat', case when dd.d <= 300 then pp.lat end$o$;
begin
  if (length(def) - length(replace(def, old, ''))) / length(old) <> 1 then
    raise exception 'tracker_scan: the position line was not found exactly once';
  end if;
  execute replace(def, old, $n$'lng', pp.lng, 'lat', pp.lat$n$);
end $$;

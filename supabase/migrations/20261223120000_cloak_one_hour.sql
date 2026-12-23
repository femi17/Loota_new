-- The Phantom Cloak lasts an hour (owner, 23 Dec 2026: "claok, should only last 1hr"), not the rest of the hunt: an
-- hour from putting it on, or the hunt's end if that comes first. use_wonder is long, so only its cloak line is changed
-- (and it must be found exactly once).
do $$
declare
  def text := pg_get_functiondef('public.use_wonder(uuid, double precision, double precision)'::regprocedure);
  old_line text := E'elsif wd.wonder = ''phantom_cloak'' then\n      lasts := hunt_end;';
  new_line text := E'elsif wd.wonder = ''phantom_cloak'' then\n      lasts := least(now() + interval ''1 hour'', hunt_end); -- an hour (owner, 23 Dec 2026)';
begin
  if array_length(string_to_array(def, old_line), 1) <> 2 then
    raise exception 'use_wonder: the cloak line was not found exactly once';
  end if;
  execute replace(def, old_line, new_line);
end $$;

-- A cloak on now lasts no more than an hour from when it was put on.
update public.wonder_events
   set ends_at = least(ends_at, at + interval '1 hour')
 where wonder = 'phantom_cloak' and ends_at > now();

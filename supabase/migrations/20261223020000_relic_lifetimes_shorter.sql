-- Shorter relic lifetimes (owner, 22 Dec 2026: "these should be shorter. IT might feel like a cheat… since orb drop in a
-- hunt, it is possible to get another"):
--   Tracker, Rain Charm, Lockdown Orb: 30 minutes, also when won from a supply drop (another drop brings another);
--   Shield, Radar, Swift Sandals: 1 hour;
--   everything else (Second Wind, Jerry Can, Fast Pass, Sands of Time, Owl Feather, Homeward Feather): 3 hours.

create or replace function public.relic_life(p_relic text)
returns interval
language sql
immutable
set search_path to ''
as $$
  select case p_relic
    when 'tracker' then interval '30 minutes'
    when 'rain_charm' then interval '30 minutes'
    when 'lockdown_orb' then interval '30 minutes'
    when 'shield' then interval '1 hour'
    when 'radar' then interval '1 hour'
    when 'swift_sandals' then interval '1 hour'
    else interval '3 hours'
  end
$$;

-- A supply drop's relic: 30 minutes (or the hunt's end, if sooner), not the whole hunt
do $migration$
declare
  def text := pg_get_functiondef('public.drop_solved(uuid, bigint)'::regprocedure);
  old constant text := 'values (p_user, d.wonder, case d.wonder when ''rain_charm'' then 2 else 1 end, ends);';
  new constant text := 'values (p_user, d.wonder, case d.wonder when ''rain_charm'' then 2 else 1 end, least(ends, now() + public.relic_life(d.wonder)));';
begin
  if (length(def) - length(replace(def, old, ''))) / length(old) <> 1 then
    raise exception 'shorter relic lifetimes: drop_solved does not hold the expected text exactly once';
  end if;
  execute replace(def, old, new);
end
$migration$;

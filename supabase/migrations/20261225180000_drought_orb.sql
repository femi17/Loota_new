-- The Drought Orb (owner, 25 Dec 2026: "Let us have a orb, that makes fuel scarcity. You cannot buy fuel for another
-- 1hour"): a Wonder from supply drops. Used in a live hunt, every other hunter (not one in the Phantom Cloak) can't buy
-- fuel for an hour: no tank filled at a station, no jerry can filled, no fuel bought by a Mirror copy. Fuel already in a
-- jerry can still pours, and the recovery truck still brings a vehicle back with its 15%.

-- The drought on a player now: when it ends and whose orb it was, or null.
create or replace function public.fuel_scarcity(p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select jsonb_build_object('until', e.ends_at, 'by', e.username)
    from public.wonder_events e
   where e.wonder = 'drought_orb' and e.ends_at > now() and p_uid = any (e.affected)
   order by e.ends_at desc
   limit 1
$$;
revoke all on function public.fuel_scarcity(uuid) from public, anon, authenticated;

do $$
declare
  def text;
  pat text;
  rep text;
begin
  -- Filling the tank at a station
  def := pg_get_functiondef('public.refuel()'::regprocedure);
  pat := $p$  if public.place_at(array['fuel'], uid, 80) is null then$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'refuel: station check not found once';
  end if;
  rep := $r$  if public.fuel_scarcity(uid) is not null then
    return jsonb_build_object('ok', false, 'reason', 'scarcity') || public.fuel_scarcity(uid); -- the Drought Orb
  end if;
$r$;
  execute replace(def, pat, rep || pat);

  -- Filling the jerry can
  def := pg_get_functiondef('public.fill_keg()'::regprocedure);
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'fill_keg: station check not found once';
  end if;
  execute replace(def, pat, rep || pat);

  -- A Mirror copy buying fuel from the holder's coins
  def := pg_get_functiondef('public.mirror_settle(uuid)'::regprocedure);
  pat := $p$      if coalesce(purse, 0) >= 2 * litres then$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'mirror_settle: purse check not found once';
  end if;
  def := replace(def, pat, $r$      if coalesce(purse, 0) >= 2 * litres and public.fuel_scarcity(p_uid) is null then$r$);
  pat := $p$set state = 'stuck', note = 'coins', leg_end_m = gone_m$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'mirror_settle: stuck note not found once';
  end if;
  execute replace(def, pat,
    $r$set state = 'stuck', note = case when public.fuel_scarcity(p_uid) is not null then 'drought' else 'coins' end, leg_end_m = gone_m$r$);

  -- Using it
  def := pg_get_functiondef('public.use_wonder(uuid, double precision, double precision)'::regprocedure);
  pat := $p$    elsif wd.wonder = 'sandstorm_crown' then$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'use_wonder: sandstorm branch not found once';
  end if;
  execute replace(def, pat, $r$    elsif wd.wonder = 'drought_orb' then
      -- An hour with no fuel for sale to any other hunter (owner, 25 Dec 2026)
      lasts := least(hunt_end, now() + interval '1 hour');
      select coalesce(array_agg(hp.user_id), '{}') into hit from public.hunt_players hp
       where hp.hunt_id = hunt and hp.finished_at is null and hp.user_id <> uid and not public.wonder_cloaked(hp.user_id, hunt);
      msg := me || ' raised the Drought Orb! Every pump has run dry: no other hunter can buy fuel for an hour.';
$r$ || pat);

  -- Falling from supply drops, with the other Wonders
  def := pg_get_functiondef('public.drop_make(uuid, text)'::regprocedure);
  pat := $p$'mirror_of_many', 'lockdown_orb', 'rain_charm', 'tracker']) x$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'drop_make: wonder list not found once';
  end if;
  execute replace(def, pat, $r$'mirror_of_many', 'lockdown_orb', 'rain_charm', 'tracker', 'drought_orb']) x$r$);

  -- Its name in the news
  def := pg_get_functiondef('public.wonder_title(text)'::regprocedure);
  pat := $p$when 'rain_charm' then 'the Rain Charm'$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'wonder_title: rain charm not found once';
  end if;
  execute replace(def, pat, $r$when 'drought_orb' then 'the Drought Orb' when 'rain_charm' then 'the Rain Charm'$r$);

  -- The player's own drought, for the map (a chip with the time left)
  def := pg_get_functiondef('public.wonder_news(bigint)'::regprocedure);
  pat := $p$    'eyeUntil', ($p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'wonder_news: eyeUntil not found once';
  end if;
  execute replace(def, pat, $r$    'droughtUntil', (select max(e.ends_at) from public.wonder_events e
                      where e.wonder = 'drought_orb' and e.ends_at > now() and uid = any (e.affected)),
$r$ || pat);
end $$;

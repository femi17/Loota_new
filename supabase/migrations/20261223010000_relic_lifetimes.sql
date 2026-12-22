-- Relic lifetimes (owner, 22 Dec 2026: "each relics had 7days expiry. That is a lot. Some relics should be once oneoff,
-- Like the tracker, once you use it to tracker another loota, it expires, the shield can last 1hr. Think of a reason time
-- for others").
--   Shield: 1 hour from when it's found, keeping off every rain and storm in that hour (it works by itself).
--   Radar, Swift Sandals: 6 hours (boosts for the moment).
--   Tracker, Rain Charm, Lockdown Orb: until the hunt ends when won from a supply drop (as before), else 12 hours.
--   Everything else (Second Wind, Jerry Can, Fast Pass, Sands of Time, Owl Feather, Homeward Feather): 24 hours.
-- The Tracker is spent once it's used to challenge someone: its 10 minutes end at the challenge.
-- Each giving function is rewritten from its live definition with one exact swap (and fails loudly if it changed).

create or replace function public.relic_life(p_relic text)
returns interval
language sql
immutable
set search_path to ''
as $$
  select case p_relic
    when 'shield' then interval '1 hour'
    when 'radar' then interval '6 hours'
    when 'swift_sandals' then interval '6 hours'
    when 'tracker' then interval '12 hours'
    when 'rain_charm' then interval '12 hours'
    when 'lockdown_orb' then interval '12 hours'
    else interval '24 hours'
  end
$$;

do $migration$
declare
  swaps constant text[][] := array[
    ['public.answer_detour(uuid, integer)', 'now() + interval ''7 days''', 'now() + public.relic_life(got_relic)'],
    ['public.djinn_chest_give(uuid, uuid)', 'now() + interval ''7 days''', 'now() + public.relic_life(r)'],
    ['public.pickup_item(uuid, double precision, double precision, text)', 'now() + interval ''7 days''', 'now() + public.relic_life(item.relic)'],
    ['public.road_gift(uuid, text)', 'now() + interval ''7 days''', 'now() + public.relic_life(gift_relic)'],
    ['public.my_effects()', 'update public.player_relics set charges = charges - 1 where id = shield;',
      'null; -- a Shield keeps rain off for its whole hour (22 Dec 2026): not used up by one'],
    ['public.showdown_challenge(uuid)', 'returning * into s;',
      'returning * into s;' || chr(10) || '  -- the Tracker is spent on the challenge it led to (owner, 22 Dec 2026)' || chr(10)
      || '  update public.player_boosts set tracker_until = now() where user_id = uid and tracker_until > now();']
  ];
  def text;
  i integer;
begin
  for i in 1 .. array_length(swaps, 1) loop
    def := pg_get_functiondef(swaps[i][1]::regprocedure);
    if (length(def) - length(replace(def, swaps[i][2], ''))) / length(swaps[i][2]) <> 1 then
      raise exception 'relic lifetimes: % does not hold the expected text exactly once', swaps[i][1];
    end if;
    execute replace(def, swaps[i][2], swaps[i][3]);
  end loop;
end
$migration$;

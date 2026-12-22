-- Relics keep until used; once used, an hour (owner, 22 Dec 2026: "all relics timer start counting after they are
-- activated not before… This made the tracker relics lapse out as it was counting down before usage"; asked which rule:
-- "No bag timer; 1 h once used"). So:
--   * a relic in the bag never lapses (relic_life: 100 years; a supply drop's relic no longer ends with the hunt);
--   * once used, its effect lasts an hour: the Tracker (was 10 min; still spent by its first challenge), the Radar (was
--     5 min), Swift Sandals (10 min), a Rain Charm's rain (10 min), a Lockdown Orb's dome (20 min);
--   * the Shield is used like the others (was: worked by itself from when it was found): an hour of no rain or storm
--     slowing you (player_boosts.shield_until, read by my_effects).
-- Relics held now and still live keep until used.

alter table public.player_boosts add column if not exists shield_until timestamptz;

create or replace function public.relic_life(p_relic text)
returns interval
language sql
immutable
set search_path to ''
as $$
  -- how long a relic keeps in the bag: until it's used (22 Dec 2026)
  select interval '100 years';
$$;

do $$
declare
  def text;
  n int;
  pat text;
begin
  -- a supply drop's relic: no longer cut off at the hunt's end
  def := pg_get_functiondef('public.drop_solved'::regproc);
  if (length(def) - length(replace(def, 'least(ends, now() + public.relic_life(d.wonder))', ''))) / length('least(ends, now() + public.relic_life(d.wonder))') <> 1 then
    raise exception 'drop_solved: expiry not found once';
  end if;
  execute replace(def, 'least(ends, now() + public.relic_life(d.wonder))', 'now() + public.relic_life(d.wonder)');

  -- use_relic: the Shield is used; every timed effect an hour
  def := pg_get_functiondef('public.use_relic'::regproc);
  pat := $p$return jsonb_build_object('ok', false, 'reason', 'passive');$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'use_relic: shield branch not found once';
  end if;
  def := replace(def, pat, $r$-- Used like the others (22 Dec 2026): an hour of no rain or storm slowing you
    valid_until := greatest(now(), coalesce((select shield_until from public.player_boosts where user_id = uid), now())) + interval '1 hour';
    insert into public.player_boosts (user_id, shield_until) values (uid, valid_until)
    on conflict (user_id) do update set shield_until = excluded.shield_until;$r$);
  n := (length(def) - length(replace(def, $p$interval '10 minutes'$p$, ''))) / length($p$interval '10 minutes'$p$);
  if n <> 3 then
    raise exception 'use_relic: expected 3 ten-minute effects, found %', n;
  end if;
  def := replace(def, $p$interval '10 minutes'$p$, $p$interval '1 hour'$p$);
  n := (length(def) - length(replace(def, $p$interval '5 minutes'$p$, ''))) / length($p$interval '5 minutes'$p$);
  if n <> 1 then
    raise exception 'use_relic: expected 1 five-minute effect, found %', n;
  end if;
  def := replace(def, $p$interval '5 minutes'$p$, $p$interval '1 hour'$p$);
  execute def;

  -- my_effects: a Shield in use (not one merely held)
  def := pg_get_functiondef('public.my_effects'::regproc);
  pat := 'select id into shield from public\.player_relics.*?if shield is not null then';
  select count(*) into n from regexp_matches(def, pat, 'g');
  if n <> 1 then
    raise exception 'my_effects: shield lookup found % times', n;
  end if;
  execute regexp_replace(def, pat, 'if exists (select 1 from public.player_boosts b where b.user_id = uid and b.shield_until > now()) then');

  -- the Lockdown Orb's dome: an hour
  def := pg_get_functiondef('public.raise_dome'::regproc);
  pat := $p$now() + interval '20 minutes'$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'raise_dome: dome time not found once';
  end if;
  execute replace(def, pat, $p$now() + interval '1 hour'$p$);
end $$;

-- relics held now, still live: they keep until used
update public.player_relics set expires_at = now() + interval '100 years' where charges > 0 and expires_at > now();

-- Owner, 20 Dec 2026: "just minor in the free roam … only major orbs affects the game and other players" and "all
-- major and powerful orbs falls from the supply drops during hunt".
-- 1. The Djinn's Wager no longer gives Wonders: its treasure is the Djinn's Chest, coins and relics that help only the
--    one who wins it (Rare: Radar, Fast Pass; Common: Shield, Second Wind, Jerry Can). A Wager nobody won makes the
--    next chest bigger (it used to add a second Wonder).
-- 2. The Lockdown Orb no longer hides on the map: it falls from supply drops, like the Wonders (one in the world).

alter table public.djinn_wagers add column if not exists prize jsonb;

-- What a chest holds: coins, one Rare relic and more of any self-only relic.
create or replace function public.djinn_chest(p_big boolean)
returns jsonb
language sql
volatile
set search_path to ''
as $$
  select jsonb_build_object(
    'coins', case when p_big then 600 else 300 end,
    'relics', (select jsonb_agg(x.r) from (
      select (array['radar', 'fast_pass'])[1 + floor(random() * 2)::integer] as r
      union all
      select (array['shield', 'shield', 'second_wind', 'second_wind', 'jerry_can', 'jerry_can', 'radar', 'fast_pass'])[1 + floor(random() * 8)::integer]
        from generate_series(1, case when p_big then 4 else 2 end)) x));
$$;

-- The winner opens the chest: its relics into the bag (7 days, as found relics), its coins into the purse.
create or replace function public.djinn_chest_give(p_user uuid, p_wager uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  pz jsonb;
  r text;
begin
  select prize into pz from public.djinn_wagers where id = p_wager;
  if pz is null then
    pz := public.djinn_chest(false); -- an older Wager made before chests
    update public.djinn_wagers set prize = pz where id = p_wager;
  end if;
  for r in select jsonb_array_elements_text(pz -> 'relics') loop
    insert into public.player_relics (user_id, relic, charges, expires_at) values (p_user, r, 1, now() + interval '7 days');
  end loop;
  if coalesce((pz ->> 'coins')::integer, 0) > 0 then
    perform public.apply_coin_change(p_user, (pz ->> 'coins')::bigint, 'earn', 'The Djinn''s Chest', 'djinn:' || p_wager);
  end if;
  return pz;
end;
$$;

revoke all on function public.djinn_chest(boolean) from public, anon, authenticated;
revoke all on function public.djinn_chest_give(uuid, uuid) from public, anon, authenticated;

create or replace function public.djinn_open_wager()
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  truth public.djinn_sites%rowtype;
  decoys bigint[];
  seals bigint[];
  prev public.djinn_wagers%rowtype;
  new_id uuid;
begin
  if exists (select 1 from public.djinn_wagers where ends_at > now() and winner is null) then
    return null; -- one at a time
  end if;
  select * into prev from public.djinn_wagers order by starts_at desc limit 1;
  select * into truth from public.djinn_sites order by random() limit 1;
  if truth.id is null then
    raise exception 'No Djinn sites loaded';
  end if;
  select array_agg(id) into decoys from (
    select s.id
      from public.djinn_sites s
     where s.id <> truth.id
       and (s.continent = truth.continent)::int + (s.setting = truth.setting)::int + (s.kind = truth.kind)::int < 3
     order by ((s.continent = truth.continent)::int + (s.setting = truth.setting)::int + (s.kind = truth.kind)::int) desc, random()
     limit 7) d;
  select array_agg(x order by random()) into seals from unnest(decoys || truth.id) x;
  -- The treasure: the Djinn's Chest (no Wonders in free roam); bigger when the last Wager went unwon.
  insert into public.djinn_wagers (ends_at, wonder, extra_wonder, prize, site_ids, real_site, riddle, gate)
  values (now() + interval '3 days', 'djinn_chest', null,
          public.djinn_chest(prev.id is not null and prev.winner is null),
          seals, truth.id,
          'My treasure lies ' || public.djinn_clue('continent', truth.continent) || ', ' || public.djinn_clue('setting', truth.setting)
            || ', ' || public.djinn_clue('kind', truth.kind) || '.',
          public.djinn_make_gate())
  returning id into new_id;
  return new_id;
end;
$function$;

-- The Lockdown Orb hides on the map no more (supply drops only).
create or replace function public.place_orb()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  return; -- since 20 Dec 2026 the Lockdown Orb only falls from supply drops in a hunt
end;
$function$;

update public.world_items set expires_at = now()
 where relic = 'lockdown_orb' and taken_by is null and expires_at > now();

create or replace function public.wonder_title(p_wonder text)
returns text
language sql
immutable
set search_path to ''
as $function$
  select case p_wonder
    when 'cataclysm_orb' then 'the Cataclysm Orb' when 'djinn_coin' then 'the Djinn''s Coin'
    when 'orb_of_oblivion' then 'the Orb of Oblivion' when 'orb_of_return' then 'the Orb of Return'
    when 'eye_of_the_djinn' then 'the Eye of the Djinn' when 'hourglass_of_ages' then 'the Hourglass of Ages'
    when 'master_key' then 'the Master Key' when 'phantom_cloak' then 'the Phantom Cloak'
    when 'carpet_of_kings' then 'the Carpet of Kings' when 'thiefs_hand' then 'the Thief''s Hand'
    when 'djinns_bargain' then 'the Djinn''s Bargain' when 'sandstorm_crown' then 'the Sandstorm Crown'
    when 'mirror_of_many' then 'the Mirror of Many' when 'seers_seal' then 'the Seer''s Seal'
    when 'lockdown_orb' then 'the Lockdown Orb' when 'djinn_chest' then 'the Djinn''s Chest'
    else 'a Wonder' end
$function$;

do $do$
declare
  src text;
  pat text;
  n integer;
begin
  -- The chamber (older Wagers): the chest instead of the Wonder.
  src := pg_get_functiondef('public.djinn_answer_chamber(uuid,text,integer[],integer[])'::regprocedure);
  pat := 'insert into public\.player_wonders \(user_id, wonder, wager_id\) values \(uid, w\.wonder, w\.id\);\s*if w\.extra_wonder is not null then\s*insert into public\.player_wonders \(user_id, wonder, wager_id\) values \(uid, w\.extra_wonder, w\.id\);\s*end if;';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'djinn_answer_chamber: % prize matches', n; end if;
  src := regexp_replace(src, pat, $r$perform public.djinn_chest_give(uid, w.id);$r$);
  pat := '''extraWonder'', w\.extra_wonder,';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'djinn_answer_chamber: % json matches', n; end if;
  src := regexp_replace(src, pat, $r$'extraWonder', w.extra_wonder, 'prize', (select x.prize from public.djinn_wagers x where x.id = w.id),$r$);
  execute src;

  -- The vault in the Djinn's place.
  src := pg_get_functiondef('public.djinn_world_room_open(uuid,integer)'::regprocedure);
  pat := 'insert into public\.player_wonders \(user_id, wonder, wager_id\) values \(p_user, wg\.wonder, wg\.id\);\s*if wg\.extra_wonder is not null then\s*insert into public\.player_wonders \(user_id, wonder, wager_id\) values \(p_user, wg\.extra_wonder, wg\.id\);\s*end if;';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'djinn_world_room_open: % prize matches', n; end if;
  src := regexp_replace(src, pat, $r$perform public.djinn_chest_give(p_user, wg.id);$r$);
  pat := '''extraWonder'', wg\.extra_wonder\)';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'djinn_world_room_open: % json matches', n; end if;
  src := regexp_replace(src, pat, $r$'extraWonder', wg.extra_wonder, 'prize', (select x.prize from public.djinn_wagers x where x.id = wg.id))$r$);
  execute src;

  -- The lamp tells what the chest holds.
  src := pg_get_functiondef('public.djinn_state()'::regprocedure);
  pat := '''extraWonder'', w\.extra_wonder, ''startsAt''';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'djinn_state: % matches', n; end if;
  src := regexp_replace(src, pat, $r$'extraWonder', w.extra_wonder, 'prize', w.prize, 'startsAt'$r$);
  execute src;

  -- Supply drops: every Wonder but the Seer's Seal, and the Lockdown Orb when nobody holds it and no drop carries it.
  src := pg_get_functiondef('public.drop_make(uuid,text)'::regprocedure);
  pat := 'w := \(array\[[^\]]*\]\)\[1 \+ floor\(random\(\) \* 13\)::integer\];';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'drop_make: % matches', n; end if;
  src := regexp_replace(src, pat, $r$select x into w from unnest(array['cataclysm_orb', 'djinn_coin', 'orb_of_oblivion', 'orb_of_return', 'eye_of_the_djinn', 'hourglass_of_ages',
              'master_key', 'phantom_cloak', 'carpet_of_kings', 'thiefs_hand', 'djinns_bargain', 'sandstorm_crown',
              'mirror_of_many', 'lockdown_orb']) x
   where x <> 'lockdown_orb'
      or (not exists (select 1 from public.player_relics r where r.relic = 'lockdown_orb' and r.charges > 0 and r.expires_at > now())
          and not exists (select 1 from public.hunt_drops o where o.wonder = 'lockdown_orb' and o.claimed_at is null and o.ends_at > now()))
   order by random() limit 1;$r$);
  execute src;

  -- The Lockdown Orb is a relic: into the bag until the hunt ends.
  src := pg_get_functiondef('public.drop_solved(uuid,bigint)'::regprocedure);
  pat := 'insert into public\.player_wonders \(user_id, wonder, expires_at\) values \(p_user, d\.wonder, ends\);';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'drop_solved: % matches', n; end if;
  src := regexp_replace(src, pat, $r$if d.wonder = 'lockdown_orb' then
    insert into public.player_relics (user_id, relic, charges, expires_at) values (p_user, 'lockdown_orb', 1, ends);
  else
    insert into public.player_wonders (user_id, wonder, expires_at) values (p_user, d.wonder, ends);
  end if;$r$);
  execute src;
end;
$do$;

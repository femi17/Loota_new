-- Owner, 20 Dec 2026:
-- 1. "when a player opens new key chapter, the supply drops … it could finish before [12 hours]": a drop falls each
--    time the hunt's leader opens a new chapter (finds key k, for k up to the last but one), on top of the random clock.
--    Counted as the best any prize-eligible hunter has reached, so a key lost and found again doesn't count twice;
--    a chapter drop waits for an open drop to end, and pushes the clock's next drop back.
-- 2. "Rain Charm and Tracker … are part of the major orb … They should be supply drop": both leave free roam (map finds,
--    Detours) and fall only from supply drops (the Tracker was never allowed in player_relics: now it is).

alter table public.hunt_drop_clock
  add column if not exists chapters_seen integer not null default 0,
  add column if not exists chapters_dropped integer not null default 0;

alter table public.player_relics drop constraint player_relics_relic_check,
  add constraint player_relics_relic_check check (relic = any (array['rain_charm', 'shield', 'radar', 'fast_pass', 'second_wind', 'jerry_can', 'lockdown_orb', 'tracker']));

alter table public.hunt_drops drop constraint hunt_drops_made_by_check,
  add constraint hunt_drops_made_by_check check (made_by = any (array['clock', 'admin', 'chapter']));

create or replace function public.drop_tick()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  h public.hunts%rowtype;
  c public.hunt_drop_clock%rowtype;
  act public.hunt_drops%rowtype;
  top integer;
  total integer;
  seen integer;
begin
  for h in select * from public.hunts where published and now() between starts_at and ends_at loop
    if public.hunt_phase(h) <> 'live' then
      continue;
    end if;
    select * into c from public.hunt_drop_clock where hunt_id = h.id;
    if c.hunt_id is null then
      insert into public.hunt_drop_clock (hunt_id, next_at) values (h.id, now() + make_interval(mins => 20 + floor(random() * 26)::integer))
      on conflict do nothing;
      continue;
    end if;
    -- New chapters opened (the leader's best; none after the final key).
    select count(*) into total from public.hunt_keys where hunt_id = h.id;
    select coalesce(max(hp.keys_held), 0) into top from public.hunt_players hp where hp.hunt_id = h.id and public.prize_eligible(hp.user_id);
    seen := least(greatest(c.chapters_seen, top), greatest(total - 1, 0));
    if seen > c.chapters_seen then
      update public.hunt_drop_clock set chapters_seen = seen where hunt_id = h.id;
    end if;
    if h.ends_at - now() < interval '40 minutes' then
      continue;
    end if;
    select * into act from public.hunt_drops where hunt_id = h.id and claimed_at is null and ends_at > now() order by id desc limit 1;
    if c.chapters_dropped < seen then
      if act.id is null then
        perform public.drop_make(h.id, 'chapter');
        update public.hunt_drop_clock
           set chapters_dropped = chapters_dropped + 1,
               next_at = greatest(next_at, now() + make_interval(mins => 45 + floor(random() * 46)::integer))
         where hunt_id = h.id;
      end if;
      continue; -- a chapter's drop waits for the open one to end
    end if;
    if now() < c.next_at then
      continue;
    end if;
    if act.id is not null then
      update public.hunt_drop_clock set next_at = act.ends_at + make_interval(mins => 10 + floor(random() * 16)::integer) where hunt_id = h.id;
      continue;
    end if;
    if not exists (select 1 from public.hunt_players where hunt_id = h.id and finished_at is null) then
      update public.hunt_drop_clock set next_at = now() + interval '10 minutes' where hunt_id = h.id;
      continue;
    end if;
    perform public.drop_make(h.id, 'clock');
    update public.hunt_drop_clock set next_at = now() + make_interval(mins => 45 + floor(random() * 46)::integer) where hunt_id = h.id;
  end loop;
end;
$function$;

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
    when 'rain_charm' then 'the Rain Charm' when 'tracker' then 'the Tracker'
    else 'a Wonder' end
$function$;

-- Free roam no longer holds them: Rain Charms lying hidden on the map fade, and open Detours offer a Shield instead.
update public.world_items set expires_at = now()
 where relic = 'rain_charm' and taken_by is null and expires_at > now();
update public.detours set reward_relic = 'shield'
 where reward_relic = 'rain_charm' and ends_at > now();

do $do$
declare
  src text;
  pat text;
  n integer;
  f regprocedure;
begin
  -- Drops: the Rain Charm and the Tracker join the pool.
  src := pg_get_functiondef('public.drop_make(uuid,text)'::regprocedure);
  pat := '''mirror_of_many'', ''lockdown_orb''\]\) x';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'drop_make: % matches', n; end if;
  src := regexp_replace(src, pat, $r$'mirror_of_many', 'lockdown_orb', 'rain_charm', 'tracker']) x$r$);
  execute src;

  -- They're relics: into the bag until the hunt ends (a Rain Charm with its 2 charges, as found ones had).
  src := pg_get_functiondef('public.drop_solved(uuid,bigint)'::regprocedure);
  pat := 'if d\.wonder = ''lockdown_orb'' then\s*insert into public\.player_relics \(user_id, relic, charges, expires_at\) values \(p_user, ''lockdown_orb'', 1, ends\);';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'drop_solved: % matches', n; end if;
  src := regexp_replace(src, pat, $r$if d.wonder in ('lockdown_orb', 'rain_charm', 'tracker') then
    insert into public.player_relics (user_id, relic, charges, expires_at)
    values (p_user, d.wonder, case d.wonder when 'rain_charm' then 2 else 1 end, ends);$r$);
  execute src;

  -- Detours (free roam) no longer hold a Rain Charm.
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname = 'public' and p.proname = 'spawn_detour' loop
    src := pg_get_functiondef(f);
    pat := '''jerry_can'', ''rain_charm'', ''tyre_kit''';
    n := regexp_count(src, pat);
    if n <> 1 then raise exception '%: % matches', f, n; end if;
    src := regexp_replace(src, pat, $r$'jerry_can', 'tyre_kit'$r$);
    execute src;
  end loop;
end;
$do$;

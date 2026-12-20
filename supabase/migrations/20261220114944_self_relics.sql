-- Owner, 20 Dec 2026: "We might need to create some minor items that benefits the player directly without affecting
-- other player" … "build them now". Four free-roam relics that help only the one who uses them:
--   Swift Sandals    walk 50% faster for 10 minutes (save_position allows it)
--   Sands of Time    armed: the next puzzle (Key Trial, quarter, Djinn room, supply drop; not a duel) gets 30 s more
--   Owl Feather      armed: the next grammar, flags or logos puzzle has one wrong answer struck from every question
--   Homeward Feather one free flight home, in free roam (not in a live hunt)
-- Found on the map, in Detours and in the Djinn's Chest.

alter table public.player_boosts
  add column if not exists sandals_until timestamptz,
  add column if not exists sands_armed boolean not null default false,
  add column if not exists owl_armed boolean not null default false;
alter table public.trial_attempts add column if not exists extra_seconds integer not null default 0;

alter table public.player_relics drop constraint player_relics_relic_check,
  add constraint player_relics_relic_check check (relic = any (array['rain_charm', 'shield', 'radar', 'fast_pass', 'second_wind', 'jerry_can',
    'lockdown_orb', 'tracker', 'swift_sandals', 'sands_of_time', 'owl_feather', 'home_feather']));
alter table public.world_items drop constraint world_items_relic_check,
  add constraint world_items_relic_check check (relic = any (array['rain_charm', 'shield', 'radar', 'fast_pass', 'second_wind', 'jerry_can',
    'lockdown_orb', 'swift_sandals', 'sands_of_time', 'owl_feather', 'home_feather']));
alter table public.detours drop constraint detours_reward_relic_check,
  add constraint detours_reward_relic_check check (reward_relic = any (array['rain_charm', 'shield', 'radar', 'fast_pass', 'second_wind', 'jerry_can',
    'swift_sandals', 'sands_of_time', 'owl_feather', 'home_feather']));

-- The armed aids, taken by the puzzle about to be made (the game's server only): Sands of Time by any puzzle, the Owl
-- Feather only by one with answers to choose from.
create or replace function public.aid_take(p_user uuid, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  s boolean;
  o boolean;
begin
  update public.player_boosts set sands_armed = false where user_id = p_user and sands_armed returning true into s;
  if p_kind in ('grammar', 'flags', 'brands') then
    update public.player_boosts set owl_armed = false where user_id = p_user and owl_armed returning true into o;
  end if;
  return jsonb_build_object('sands', coalesce(s, false), 'owl', coalesce(o, false));
end;
$$;

-- Sands of Time on a Key Trial puzzle: its clock and its full time both grow.
create or replace function public.aid_trial_time(p_attempt uuid, p_secs integer)
returns void
language sql
security definer
set search_path to ''
as $$
  update public.trial_attempts
     set extra_seconds = extra_seconds + p_secs, deadline = deadline + make_interval(secs => p_secs)
   where id = p_attempt and status = 'active' and deadline is not null;
$$;

revoke all on function public.aid_take(uuid, text) from public, anon, authenticated;
revoke all on function public.aid_trial_time(uuid, integer) from public, anon, authenticated;

-- What the phone needs to know after a reload: the Sandals' time left, and which aids are armed.
create or replace function public.my_aids()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select jsonb_build_object('now', now(),
    'sandalsUntil', (select case when b.sandals_until > now() then b.sandals_until end from public.player_boosts b where b.user_id = auth.uid()),
    'sands', coalesce((select b.sands_armed from public.player_boosts b where b.user_id = auth.uid()), false),
    'owl', coalesce((select b.owl_armed from public.player_boosts b where b.user_id = auth.uid()), false));
$$;
revoke all on function public.my_aids() from public, anon;
grant execute on function public.my_aids() to authenticated;

-- The Homeward Feather: home, as if flown (free roam only).
create or replace function public.home_feather(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  pos public.player_positions%rowtype;
  h_lng double precision;
  h_lat double precision;
begin
  if public.in_live_hunt(p_user) then
    return jsonb_build_object('ok', false, 'reason', 'in_hunt');
  end if;
  if exists (select 1 from public.transit_trips where user_id = p_user and ended_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'trip');
  end if;
  if exists (select 1 from public.hospital_visits where user_id = p_user and left_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'hospital');
  end if;
  if (public.jailed(p_user)).id is not null then
    return jsonb_build_object('ok', false, 'reason', 'jailed');
  end if;
  select home_lng, home_lat into h_lng, h_lat from public.profiles where id = p_user;
  if h_lng is null then
    return jsonb_build_object('ok', false, 'reason', 'no_home');
  end if;
  select * into pos from public.player_positions where user_id = p_user for update;
  if pos.fainted_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'fainted');
  end if;
  if pos.user_id is not null and public.distance_m(pos.lng, pos.lat, h_lng, h_lat) < 200 then
    return jsonb_build_object('ok', false, 'reason', 'at_home');
  end if;
  update public.player_positions set lng = h_lng, lat = h_lat, mode = 'walk', updated_at = now(), resting_since = null where user_id = p_user;
  update public.player_vehicles set in_use = false where user_id = p_user and in_use;
  -- As if flown there: save_position allows the step from home to its nearest road.
  insert into public.transit_trips (user_id, mode, from_name, to_name, to_lng, to_lat, path, path_m, fare, departs_at, arrives_at, ended_at, outcome)
  values (p_user, 'plane', 'The Homeward Feather', 'home', h_lng, h_lat,
          jsonb_build_array(jsonb_build_array(coalesce(pos.lng, h_lng), coalesce(pos.lat, h_lat)), jsonb_build_array(h_lng, h_lat)),
          public.distance_m(coalesce(pos.lng, h_lng), coalesce(pos.lat, h_lat), h_lng, h_lat), 0, now(), now(), now(), 'arrived');
  return jsonb_build_object('ok', true, 'lng', h_lng, 'lat', h_lat);
end;
$$;
revoke all on function public.home_feather(uuid) from public, anon, authenticated;

-- The Djinn's Chest can hold the new relics too.
create or replace function public.djinn_chest(p_big boolean)
returns jsonb
language sql
volatile
set search_path to ''
as $$
  select jsonb_build_object(
    'coins', case when p_big then 600 else 300 end,
    'relics', (select jsonb_agg(x.r) from (
      select (array['radar', 'fast_pass', 'swift_sandals', 'owl_feather'])[1 + floor(random() * 4)::integer] as r
      union all
      select (array['shield', 'second_wind', 'jerry_can', 'sands_of_time', 'home_feather', 'shield', 'second_wind', 'sands_of_time',
                    'radar', 'fast_pass', 'swift_sandals', 'owl_feather'])[1 + floor(random() * 12)::integer]
        from generate_series(1, case when p_big then 4 else 2 end)) x));
$$;

do $do$
declare
  src text;
  pat text;
  n integer;
  f regprocedure;
begin
  -- use_relic: the four new relics.
  src := pg_get_functiondef('public.use_relic(uuid)'::regprocedure);
  pat := '  skipped jsonb;\n';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'use_relic decl: % matches', n; end if;
  src := regexp_replace(src, pat, E'  skipped jsonb;\n  home_out jsonb;\n');
  pat := '  elsif r\.relic = ''rain_charm'' then\n';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'use_relic branch: % matches', n; end if;
  src := regexp_replace(src, pat, $r$  elsif r.relic = 'swift_sandals' then
    -- Swift Sandals (self only, 20 Dec 2026): walking 50% faster for 10 minutes (save_position allows it)
    valid_until := greatest(now(), coalesce((select sandals_until from public.player_boosts where user_id = uid), now())) + interval '10 minutes';
    insert into public.player_boosts (user_id, sandals_until) values (uid, valid_until)
    on conflict (user_id) do update set sandals_until = excluded.sandals_until;
  elsif r.relic in ('sands_of_time', 'owl_feather') then
    -- Armed for the next puzzle (aid_take): one of each at a time
    if exists (select 1 from public.player_boosts b where b.user_id = uid
                and case r.relic when 'sands_of_time' then b.sands_armed else b.owl_armed end) then
      return jsonb_build_object('ok', false, 'reason', 'armed');
    end if;
    insert into public.player_boosts (user_id, sands_armed, owl_armed)
    values (uid, r.relic = 'sands_of_time', r.relic = 'owl_feather')
    on conflict (user_id) do update set sands_armed = public.player_boosts.sands_armed or excluded.sands_armed,
                                        owl_armed = public.player_boosts.owl_armed or excluded.owl_armed;
  elsif r.relic = 'home_feather' then
    home_out := public.home_feather(uid);
    if not (home_out ->> 'ok')::boolean then
      return home_out;
    end if;
  elsif r.relic = 'rain_charm' then
$r$);
  pat := '''remounted'', remounted\);';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'use_relic return: % matches', n; end if;
  src := regexp_replace(src, pat, $r$'remounted', remounted) || coalesce(home_out - 'ok', '{}'::jsonb);$r$);
  execute src;

  -- save_position: the Sandals' pace is allowed (and isn't counted as sprinting).
  src := pg_get_functiondef('public.save_position(double precision,double precision,text)'::regprocedure);
  pat := '  budget_m double precision;\nbegin';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'save_position decl: % matches', n; end if;
  src := regexp_replace(src, pat, E'  budget_m double precision;\n  swift double precision := 1; -- Swift Sandals on: walking 1.5 times as fast\nbegin');
  pat := '  speed := greatest\(public\.max_travel_speed\(from_mode\), public\.max_travel_speed\(p_mode\)\);\n';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'save_position speed: % matches', n; end if;
  src := regexp_replace(src, pat, $r$  speed := greatest(public.max_travel_speed(from_mode), public.max_travel_speed(p_mode));
  if p_mode = 'walk' and exists (select 1 from public.player_boosts b where b.user_id = uid and b.sandals_until > now() - interval '15 seconds') then
    swift := 1.5;
    speed := speed * swift;
  end if;
$r$);
  pat := 'sprinting := moved_m / greatest\(secs, 0\.5\) > public\.base_speed\(p_mode\) \* 1\.15;';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'save_position sprint: % matches', n; end if;
  src := regexp_replace(src, pat, $r$sprinting := moved_m / greatest(secs, 0.5) > public.base_speed(p_mode) * swift * 1.15;$r$);
  execute src;

  -- The Key Trial's full time includes Sands of Time.
  src := pg_get_functiondef('public.trial_view(trial_attempts,integer)'::regprocedure);
  pat := '''seconds'', public\.puzzle_seconds\(t\.kind, t\.level\),';
  n := regexp_count(src, pat);
  if n <> 1 then raise exception 'trial_view: % matches', n; end if;
  src := regexp_replace(src, pat, $r$'seconds', public.puzzle_seconds(t.kind, t.level) + coalesce(t.extra_seconds, 0),$r$);
  execute src;

  -- Detours can hold them.
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname = 'public' and p.proname = 'spawn_detour' loop
    src := pg_get_functiondef(f);
    pat := 'common text\[\] := array\[''shield'', ''second_wind'', ''jerry_can'', ''tyre_kit''\];';
    n := regexp_count(src, pat);
    if n <> 1 then raise exception '% common: % matches', f, n; end if;
    src := regexp_replace(src, pat, $r$common text[] := array['shield', 'second_wind', 'jerry_can', 'tyre_kit', 'sands_of_time', 'home_feather'];$r$);
    pat := 'rare text\[\] := array\[''radar'', ''fast_pass''\];';
    n := regexp_count(src, pat);
    if n <> 1 then raise exception '% rare: % matches', f, n; end if;
    src := regexp_replace(src, pat, $r$rare text[] := array['radar', 'fast_pass', 'swift_sandals', 'owl_feather'];$r$);
    execute src;
  end loop;
end;
$do$;

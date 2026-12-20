-- Supply drops (owner, 20 Dec 2026: "COD … when they drop the box of supply. This is what we do. Like we light up a
-- location in the 3d world … It should not be close to any user it has to be a totally random location, we know what
-- is there any they race to get it. Then when they reach, they all have to solve 3 puzzle. first to win it get its";
-- "Any random orb"; "everyone see the location not hidden"; "the timing has to be randm"; "launch it now, and leave it
-- forever … the major orbs are found within the hunt … it gives fair advantage to everyone at the same time").
--
-- During a live hunt a drop falls at a random time: the first 20–45 minutes after the hunt goes live, then every 45–90
-- minutes, one at a time, none in the last 40 minutes. Everyone in the hunt sees where (a road spot inside the hunt's
-- area, near one of its key areas but at least 1 km from every key and as far as it can be from every hunter: 3 km in
-- a state hunt, 8 km in a country or world hunt) and which Wonder it holds. It lands 2 minutes after the news, then
-- waits 20 minutes (30 in a country or world hunt). Within 60 m of it a hunter opens it: 3 puzzles in a row (the same
-- kinds for everyone, each their own questions), each on its own clock; out of time, thrown about 2 km away. The first
-- to solve all 3 takes the Wonder, theirs until the hunt ends. Staff and test accounts can't take one in a published
-- hunt (prize_eligible).

create table public.hunt_drops (
  id bigint generated always as identity primary key,
  hunt_id uuid not null references public.hunts(id) on delete cascade,
  wonder text not null,
  kinds text[] not null,
  lng double precision not null,
  lat double precision not null,
  place_name text,
  announced_at timestamptz not null default now(),
  lands_at timestamptz not null,
  ends_at timestamptz not null,
  claimed_by uuid references public.profiles(id) on delete set null,
  claimed_at timestamptz,
  made_by text not null default 'clock' check (made_by in ('clock', 'admin'))
);
create index hunt_drops_hunt on public.hunt_drops (hunt_id, id desc);
alter table public.hunt_drops enable row level security;
revoke all on public.hunt_drops from anon, authenticated;

-- When each live hunt's next drop falls
create table public.hunt_drop_clock (
  hunt_id uuid primary key references public.hunts(id) on delete cascade,
  next_at timestamptz not null
);
alter table public.hunt_drop_clock enable row level security;
revoke all on public.hunt_drop_clock from anon, authenticated;

-- Each hunter's go at a drop: how many of its 3 puzzles they've solved, and the one in front of them
create table public.drop_runs (
  drop_id bigint not null references public.hunt_drops(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  solved integer not null default 0 check (solved between 0 and 3),
  kind text,
  puzzle jsonb,
  solution jsonb,
  started_at timestamptz,
  seconds integer,
  tries integer not null default 0,
  thrown_at timestamptz,
  primary key (drop_id, user_id)
);
alter table public.drop_runs enable row level security;
revoke all on public.drop_runs from anon, authenticated;

-- A Wonder's name for the news (as src/game/wonders.ts)
create or replace function public.wonder_title(p_wonder text)
returns text
language sql
immutable
set search_path to ''
as $$
  select case p_wonder
    when 'cataclysm_orb' then 'the Cataclysm Orb' when 'djinn_coin' then 'the Djinn''s Coin'
    when 'orb_of_oblivion' then 'the Orb of Oblivion' when 'orb_of_return' then 'the Orb of Return'
    when 'eye_of_the_djinn' then 'the Eye of the Djinn' when 'hourglass_of_ages' then 'the Hourglass of Ages'
    when 'master_key' then 'the Master Key' when 'phantom_cloak' then 'the Phantom Cloak'
    when 'carpet_of_kings' then 'the Carpet of Kings' when 'thiefs_hand' then 'the Thief''s Hand'
    when 'djinns_bargain' then 'the Djinn''s Bargain' when 'sandstorm_crown' then 'the Sandstorm Crown'
    when 'mirror_of_many' then 'the Mirror of Many' when 'seers_seal' then 'the Seer''s Seal'
    else 'a Wonder' end
$$;

-- Thrown about 2 km from a drop (out of time on its puzzle, or beaten in a duel there). The Djinn's Coin saves them.
create or replace function public.drop_throw(p_user uuid, p_drop bigint)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  d public.hunt_drops%rowtype;
  bearing double precision := random() * 2 * pi();
  to_lng double precision;
  to_lat double precision;
  who text;
begin
  select * into d from public.hunt_drops where id = p_drop;
  if public.coin_saves(p_user) then
    select username into who from public.profiles where id = p_user;
    insert into public.wonder_events (wonder, user_id, username, hunt_id, message)
    values ('djinn_coin', p_user, who, d.hunt_id, who || '''s Djinn''s Coin glowed: they ran out of time at the supply drop and stood their ground!');
    select lng, lat into to_lng, to_lat from public.player_positions where user_id = p_user;
    return jsonb_build_object('lng', to_lng, 'lat', to_lat, 'saved', true);
  end if;
  select p.street_lng, p.street_lat into to_lng, to_lat from public.places p
   where p.street_lng is not null
     and p.lat between d.lat - 0.03 and d.lat + 0.03 and p.lng between d.lng - 0.03 and d.lng + 0.03
     and public.distance_m(d.lng, d.lat, p.street_lng, p.street_lat) between 1500 and 2500
   order by random() limit 1;
  if to_lng is null then
    to_lat := d.lat + 2000 * cos(bearing) / 110574;
    to_lng := d.lng + 2000 * sin(bearing) / (111320 * cos(radians(d.lat)));
  end if;
  update public.player_positions set lng = to_lng, lat = to_lat, updated_at = now(), resting_since = null where user_id = p_user;
  update public.player_vehicles set lng = to_lng, lat = to_lat where user_id = p_user and in_use;
  return jsonb_build_object('lng', to_lng, 'lat', to_lat, 'saved', false);
end;
$$;

-- A drop for a hunt now: a random Wonder at a random road spot (see the top). Null if one is already waiting or no
-- spot could be found.
create or replace function public.drop_make(p_hunt uuid, p_by text default 'clock')
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  h public.hunts%rowtype;
  a_lng double precision;
  a_lat double precision;
  pick_name text;
  pick_lng double precision;
  pick_lat double precision;
  away double precision;
  rmin double precision;
  rmax double precision;
  open_min integer;
  deg double precision;
  box record;
  w text;
  kinds text[];
  d public.hunt_drops%rowtype;
  attempt integer := 0;
begin
  select * into h from public.hunts where id = p_hunt;
  if h.id is null then
    return null;
  end if;
  if exists (select 1 from public.hunt_drops where hunt_id = p_hunt and claimed_at is null and ends_at > now()) then
    return null;
  end if;
  if h.region = 'state' then
    away := 3000; rmin := 1500; rmax := 15000; open_min := 20;
  else
    away := 8000; rmin := 3000; rmax := 40000; open_min := 30;
  end if;
  -- Inside the hunt's area: in a state or country hunt, within the box around its keys (and a kilometre more)
  select min(coalesce(k.area_lng, k.spot_lng)) - 0.01 as w, max(coalesce(k.area_lng, k.spot_lng)) + 0.01 as e,
         min(coalesce(k.area_lat, k.spot_lat)) - 0.01 as s, max(coalesce(k.area_lat, k.spot_lat)) + 0.01 as n
    into box from public.hunt_keys k where k.hunt_id = p_hunt;
  while pick_lng is null and attempt < 4 loop
    attempt := attempt + 1;
    -- Near one of the hunt's key areas, at random
    select coalesce(k.area_lng, k.spot_lng), coalesce(k.area_lat, k.spot_lat) into a_lng, a_lat
      from public.hunt_keys k where k.hunt_id = p_hunt and coalesce(k.area_lng, k.spot_lng) is not null
     order by random() limit 1;
    if a_lng is null then
      return null;
    end if;
    deg := rmax / 110574.0;
    select c.name, c.lng, c.lat into pick_name, pick_lng, pick_lat from (
      select p.name, p.street_lng as lng, p.street_lat as lat,
             (select min(public.distance_m(p.street_lng, p.street_lat, pp.lng, pp.lat))
                from public.hunt_players hp join public.player_positions pp on pp.user_id = hp.user_id
               where hp.hunt_id = p_hunt and hp.finished_at is null) as nearest
        from public.places p
       where p.street_lng is not null
         and p.lat between a_lat - deg and a_lat + deg
         and p.lng between a_lng - deg / cos(radians(a_lat)) and a_lng + deg / cos(radians(a_lat))
         and (h.region = 'world' or (p.street_lng between box.w and box.e and p.street_lat between box.s and box.n))
         and public.distance_m(a_lng, a_lat, p.street_lng, p.street_lat) between rmin and rmax
         and not exists (select 1 from public.hunt_keys k where k.hunt_id = p_hunt
                           and public.distance_m(p.street_lng, p.street_lat, coalesce(k.spot_lng, k.area_lng), coalesce(k.spot_lat, k.area_lat)) < 1000)
       order by random() limit 300) c
     order by case when coalesce(c.nearest, 1e9) >= away then 0 else 1 end,
              case when coalesce(c.nearest, 1e9) >= away then random() else -c.nearest end
     limit 1;
  end loop;
  if pick_lng is null then
    return null;
  end if;
  -- Any Wonder that works in a hunt (the Seer's Seal is for the Djinn's map, which is closed while a hunt is live)
  w := (array['cataclysm_orb', 'djinn_coin', 'orb_of_oblivion', 'orb_of_return', 'eye_of_the_djinn', 'hourglass_of_ages',
              'master_key', 'phantom_cloak', 'carpet_of_kings', 'thiefs_hand', 'djinns_bargain', 'sandstorm_crown',
              'mirror_of_many'])[1 + floor(random() * 13)::integer];
  -- Its 3 locks: the same kinds for everyone at this drop
  select array_agg(x.k) into kinds from (
    select k from unnest(array['grammar', 'algebra', 'countries', 'flags', 'brands', 'vowels', 'route', 'threads', 'sudoku', 'chain', 'ladder']) k
     order by random() limit 3) x;
  insert into public.hunt_drops (hunt_id, wonder, kinds, lng, lat, place_name, lands_at, ends_at, made_by)
  values (p_hunt, w, kinds, pick_lng, pick_lat, pick_name, now() + interval '2 minutes',
          now() + interval '2 minutes' + make_interval(mins => open_min), coalesce(p_by, 'clock'))
  returning * into d;
  insert into public.hunt_events (hunt_id, user_id, kind, text)
  values (p_hunt, null, 'drop', '📦 Supply drop incoming near ' || coalesce(pick_name, 'a road') || ': ' || public.wonder_title(w) || '. First to solve its 3 puzzles takes it!');
  return jsonb_build_object('id', d.id, 'wonder', d.wonder, 'lng', d.lng, 'lat', d.lat, 'place', d.place_name, 'landsAt', d.lands_at, 'endsAt', d.ends_at);
end;
$$;

-- Every minute: each live hunt's drop clock (pg_cron)
create or replace function public.drop_tick()
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  h public.hunts%rowtype;
  c public.hunt_drop_clock%rowtype;
  act public.hunt_drops%rowtype;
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
    if now() < c.next_at or h.ends_at - now() < interval '40 minutes' then
      continue;
    end if;
    select * into act from public.hunt_drops where hunt_id = h.id and claimed_at is null and ends_at > now() order by id desc limit 1;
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
$$;

-- An admin drops one now (a hunt under way, published or a test)
create or replace function public.drop_now(p_hunt uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  r jsonb;
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Admins only';
  end if;
  if not exists (select 1 from public.hunts where id = p_hunt and now() between starts_at and ends_at) then
    return jsonb_build_object('ok', false, 'reason', 'not_live');
  end if;
  r := public.drop_make(p_hunt, 'admin');
  if r is null then
    return jsonb_build_object('ok', false, 'reason', case when exists (select 1 from public.hunt_drops where hunt_id = p_hunt and claimed_at is null and ends_at > now()) then 'waiting' else 'no_spot' end);
  end if;
  return jsonb_build_object('ok', true, 'drop', r);
end;
$$;

-- Can this hunter work on this drop now? Null if so, else why not.
create or replace function public.drop_blocked(p_user uuid, p_drop bigint)
returns text
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  d public.hunt_drops%rowtype;
  pos public.player_positions%rowtype;
begin
  select * into d from public.hunt_drops where id = p_drop;
  if d.id is null or public.live_hunt_of(p_user) is distinct from d.hunt_id then
    return 'no_drop';
  end if;
  if d.claimed_by is not null then
    return 'claimed';
  end if;
  if now() < d.lands_at then
    return 'falling';
  end if;
  if now() > d.ends_at then
    return 'gone';
  end if;
  if not public.prize_eligible(p_user) and (select published from public.hunts where id = d.hunt_id) then
    return 'staff';
  end if;
  select * into pos from public.player_positions where user_id = p_user;
  if pos.user_id is null or public.distance_m(pos.lng, pos.lat, d.lng, d.lat) > 60 then
    return 'far';
  end if;
  if exists (select 1 from public.showdowns s where (s.thief = p_user or s.target = p_user) and s.status in ('challenged', 'running', 'fight')) then
    return 'duel';
  end if;
  return null;
end;
$$;

-- Before a puzzle is made: where the hunter's go stands (as house_room_try). Out of time and not yet thrown: thrown.
create or replace function public.drop_try(p_user uuid, p_drop bigint)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  why text := public.drop_blocked(p_user, p_drop);
  v public.drop_runs%rowtype;
  landed jsonb;
begin
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  select * into v from public.drop_runs where drop_id = p_drop and user_id = p_user for update;
  if v.drop_id is null or v.puzzle is null then
    return jsonb_build_object('ok', true, 'try', coalesce(v.tries, 0), 'solved', coalesce(v.solved, 0), 'fresh', true);
  end if;
  if now() <= v.started_at + make_interval(secs => v.seconds + 3) then
    return jsonb_build_object('ok', true, 'try', v.tries, 'solved', v.solved);
  end if;
  if v.thrown_at is null then
    update public.drop_runs set thrown_at = now() where drop_id = p_drop and user_id = p_user;
    landed := public.drop_throw(p_user, p_drop);
    return jsonb_build_object('ok', false, 'reason', 'thrown', 'lng', landed -> 'lng', 'lat', landed -> 'lat',
      'saved', coalesce((landed ->> 'saved')::boolean, false));
  end if;
  return jsonb_build_object('ok', true, 'try', v.tries + 1, 'solved', v.solved, 'fresh', true);
end;
$$;

-- Keep the puzzle just made (unless one is already under way), and send it without its answer
create or replace function public.drop_ready(p_user uuid, p_drop bigint, p_kind text, p_puzzle jsonb, p_solution jsonb, p_try integer, p_seconds integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  why text := public.drop_blocked(p_user, p_drop);
  v public.drop_runs%rowtype;
  secs integer := greatest(20, least(300, coalesce(p_seconds, 60)));
begin
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  insert into public.drop_runs (drop_id, user_id, kind, puzzle, solution, started_at, seconds, tries)
  values (p_drop, p_user, p_kind, p_puzzle, p_solution, now(), secs, coalesce(p_try, 0))
  on conflict (drop_id, user_id) do update
     set kind = excluded.kind, puzzle = excluded.puzzle, solution = excluded.solution, started_at = now(),
         seconds = excluded.seconds, tries = excluded.tries, thrown_at = null
   where public.drop_runs.puzzle is null or public.drop_runs.tries < excluded.tries;
  select * into v from public.drop_runs where drop_id = p_drop and user_id = p_user;
  return jsonb_build_object('ok', true, 'step', v.solved + 1, 'kind', v.kind, 'puzzle', v.puzzle, 'seconds', v.seconds,
    'secondsLeft', greatest(0, ceil(extract(epoch from v.started_at + make_interval(secs => v.seconds) - now()))));
end;
$$;

-- The puzzle in front of the hunter, with its answer (for the server's check only)
create or replace function public.drop_get(p_user uuid, p_drop bigint)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  why text := public.drop_blocked(p_user, p_drop);
  v public.drop_runs%rowtype;
begin
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  select * into v from public.drop_runs where drop_id = p_drop and user_id = p_user;
  if v.drop_id is null or v.puzzle is null then
    return jsonb_build_object('ok', false, 'reason', 'no_puzzle');
  end if;
  return jsonb_build_object('ok', true, 'kind', v.kind, 'puzzle', v.puzzle, 'solution', v.solution, 'solved', v.solved,
    'late', now() > v.started_at + make_interval(secs => v.seconds + 3));
end;
$$;

-- A puzzle solved: on to the next, or (the third) the drop is theirs if nobody beat them to it
create or replace function public.drop_solved(p_user uuid, p_drop bigint)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  why text := public.drop_blocked(p_user, p_drop);
  v public.drop_runs%rowtype;
  d public.hunt_drops%rowtype;
  who text;
  ends timestamptz;
begin
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why,
      'by', (select pr.username from public.hunt_drops x join public.profiles pr on pr.id = x.claimed_by where x.id = p_drop));
  end if;
  update public.drop_runs set solved = least(3, solved + 1), kind = null, puzzle = null, solution = null, started_at = null, tries = 0, thrown_at = null
   where drop_id = p_drop and user_id = p_user and puzzle is not null
   returning * into v;
  if v.drop_id is null then
    return jsonb_build_object('ok', false, 'reason', 'no_puzzle');
  end if;
  if v.solved < 3 then
    return jsonb_build_object('ok', true, 'solved', v.solved);
  end if;
  update public.hunt_drops set claimed_by = p_user, claimed_at = now() where id = p_drop and claimed_by is null returning * into d;
  if d.id is null then
    return jsonb_build_object('ok', false, 'reason', 'claimed',
      'by', (select pr.username from public.hunt_drops x join public.profiles pr on pr.id = x.claimed_by where x.id = p_drop));
  end if;
  select ends_at into ends from public.hunts where id = d.hunt_id;
  insert into public.player_wonders (user_id, wonder, expires_at) values (p_user, d.wonder, ends);
  select username into who from public.profiles where id = p_user;
  insert into public.hunt_events (hunt_id, user_id, kind, text)
  values (d.hunt_id, p_user, 'drop_won', '📦 ' || who || ' cracked the supply drop and took ' || public.wonder_title(d.wonder) || '!');
  return jsonb_build_object('ok', true, 'solved', 3, 'won', true, 'wonder', d.wonder);
end;
$$;

-- The drop a hunter's live hunt has now (or just had), for the game's screen
create or replace function public.drop_view(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  hunt uuid := public.live_hunt_of(p_user);
  d public.hunt_drops%rowtype;
  v public.drop_runs%rowtype;
begin
  if hunt is null then
    return null;
  end if;
  select * into d from public.hunt_drops
   where hunt_id = hunt and ((claimed_at is null and ends_at > now() - interval '2 minutes') or claimed_at > now() - interval '2 minutes')
   order by id desc limit 1;
  if d.id is null then
    return null;
  end if;
  select * into v from public.drop_runs where drop_id = d.id and user_id = p_user;
  return jsonb_build_object('id', d.id, 'wonder', d.wonder, 'kinds', to_jsonb(d.kinds), 'lng', d.lng, 'lat', d.lat, 'place', d.place_name,
    'announcedAt', d.announced_at, 'landsAt', d.lands_at, 'endsAt', d.ends_at, 'claimedAt', d.claimed_at,
    'claimedBy', (select username from public.profiles where id = d.claimed_by), 'mine', d.claimed_by = p_user,
    'solved', coalesce(v.solved, 0),
    'racers', (select count(*) from public.drop_runs r where r.drop_id = d.id and (r.solved > 0 or r.puzzle is not null)),
    'staff', not public.prize_eligible(p_user) and (select published from public.hunts where id = d.hunt_id));
end;
$$;

-- The news the game asks for every few seconds carries the drop too
do $$
declare
  src text := pg_get_functiondef('public.wonder_news(bigint)'::regprocedure);
  hit integer := (length(src) - length(replace(src, '''position'', case when', ''))) / length('''position'', case when');
begin
  if hit <> 1 then
    raise exception 'wonder_news: expected one position line, found %', hit;
  end if;
  execute replace(src, '''position'', case when', '''drop'', public.drop_view(uid),' || chr(10) || '    ''position'', case when');
end;
$$;

revoke execute on function public.drop_throw(uuid, bigint), public.drop_make(uuid, text), public.drop_tick(), public.drop_blocked(uuid, bigint),
  public.drop_try(uuid, bigint), public.drop_ready(uuid, bigint, text, jsonb, jsonb, integer, integer), public.drop_get(uuid, bigint),
  public.drop_solved(uuid, bigint), public.drop_view(uuid) from public, anon, authenticated;
revoke execute on function public.drop_now(uuid) from public, anon;
grant execute on function public.drop_now(uuid) to authenticated;

select cron.schedule('drop-tick', '* * * * *', 'select public.drop_tick()');

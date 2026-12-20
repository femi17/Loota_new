-- Duels at a supply drop (owner, 20 Dec 2026: "he could bring one or 2 players to the location and each, can even
-- challenge one another, like the steal we have"). A showdown with drop_id: two hunters within 60 m of a landed drop,
-- the challenger stakes the usual coins, the other picks the battle or runs (as a key showdown). The loser's drop
-- puzzles are wiped (back to the first) and they're thrown about 2 km away; the winner gets their stake back (the
-- challenger) or the challenger's stake (the defender). One duel per pair per drop. The broadcast shows the drop.

alter table public.showdowns add column drop_id bigint references public.hunt_drops(id) on delete set null;

-- Who I can duel at the drop I'm standing at
create or replace function public.drop_targets()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  hunt uuid;
  me public.player_positions%rowtype;
  d public.hunt_drops%rowtype;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  hunt := public.live_hunt_of(uid);
  select * into me from public.player_positions where user_id = uid;
  if hunt is null or me.user_id is null then
    return '[]'::jsonb;
  end if;
  select * into d from public.hunt_drops
   where hunt_id = hunt and claimed_by is null and now() between lands_at and ends_at order by id desc limit 1;
  if d.id is null or public.distance_m(me.lng, me.lat, d.lng, d.lat) > 60 then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.user_id, 'name', pr.username, 'keys', coalesce(r.solved, 0), 'drop', true,
             'metres', round(public.distance_m(me.lng, me.lat, pp.lng, pp.lat)), 'blocked', public.drop_duel_blocked(d.id, p.user_id, uid),
             'safeUntil', null))
      from public.hunt_players p
      join public.profiles pr on pr.id = p.user_id
      join public.player_positions pp on pp.user_id = p.user_id
      left join public.drop_runs r on r.drop_id = d.id and r.user_id = p.user_id
     where p.hunt_id = hunt and p.user_id <> uid and p.finished_at is null
       and pp.lat between d.lat - 0.001 and d.lat + 0.001
       and public.distance_m(d.lng, d.lat, pp.lng, pp.lat) <= 60
       and not public.wonder_cloaked(p.user_id, hunt)), '[]'::jsonb);
end;
$$;

-- Why a rival at the drop can't be challenged now (null: they can)
create or replace function public.drop_duel_blocked(p_drop bigint, p_target uuid, p_thief uuid)
returns text
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  pos public.player_positions%rowtype;
begin
  select * into pos from public.player_positions where user_id = p_target;
  if pos.user_id is null or pos.updated_at < now() - interval '90 seconds' then
    return 'offline';
  end if;
  if exists (select 1 from public.showdowns s where s.drop_id = p_drop and s.status <> 'cancelled'
               and ((s.thief = p_thief and s.target = p_target) or (s.thief = p_target and s.target = p_thief))) then
    return 'done';
  end if;
  if exists (select 1 from public.showdowns s where (s.thief = p_target or s.target = p_target) and s.status in ('challenged', 'running', 'fight')) then
    return 'busy';
  end if;
  if exists (select 1 from public.trial_attempts t where t.user_id = p_target and t.status = 'active')
     or (public.jailed(p_target)).id is not null
     or public.chased(p_target)
     or public.wonder_cloaked(p_target, (select hunt_id from public.hunt_drops where id = p_drop)) then
    return 'busy';
  end if;
  return null;
end;
$$;

-- Challenge a rival at the drop
create or replace function public.drop_challenge(p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  hunt uuid;
  me public.player_positions%rowtype;
  them public.player_positions%rowtype;
  d public.hunt_drops%rowtype;
  why text;
  have bigint;
  kinds text[];
  s public.showdowns%rowtype;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  hunt := public.live_hunt_of(uid);
  if hunt is null then
    return jsonb_build_object('ok', false, 'reason', 'no_hunt');
  end if;
  if p_target = uid then
    return jsonb_build_object('ok', false, 'reason', 'self');
  end if;
  select * into d from public.hunt_drops
   where hunt_id = hunt and claimed_by is null and now() between lands_at and ends_at order by id desc limit 1;
  if d.id is null then
    return jsonb_build_object('ok', false, 'reason', 'no_drop');
  end if;
  if exists (select 1 from public.showdowns where (thief = uid or target = uid) and status in ('challenged', 'running', 'fight')) then
    return jsonb_build_object('ok', false, 'reason', 'busy_me');
  end if;
  if (select count(*) from public.showdowns where thief = uid and created_at > now() - interval '1 day' and status <> 'cancelled') >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;
  if exists (select 1 from public.trial_attempts t where t.user_id = uid and t.status = 'active') or (public.jailed(uid)).id is not null or public.chased(uid) then
    return jsonb_build_object('ok', false, 'reason', 'busy_me');
  end if;
  if not exists (select 1 from public.hunt_players where hunt_id = hunt and user_id = p_target and finished_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'not_in_hunt');
  end if;
  why := public.drop_duel_blocked(d.id, p_target, uid);
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  select * into me from public.player_positions where user_id = uid;
  select * into them from public.player_positions where user_id = p_target;
  if me.user_id is null or public.distance_m(me.lng, me.lat, d.lng, d.lat) > 60 or public.distance_m(them.lng, them.lat, d.lng, d.lat) > 60 then
    return jsonb_build_object('ok', false, 'reason', 'far');
  end if;
  select pr.coins into have from public.profiles pr where pr.id = uid;
  if coalesce(have, 0) < public.showdown_stake() then
    return jsonb_build_object('ok', false, 'reason', 'coins', 'stake', public.showdown_stake());
  end if;
  select array_agg(x.k) into kinds from (select k from unnest(array['flags', 'brands', 'grammar', 'algebra', 'countries', 'vowels', 'chain', 'ladder']) k order by random() limit 3) x;
  perform public.apply_coin_change(uid, -public.showdown_stake(), 'spend', 'Showdown stake (supply drop)', null);
  insert into public.showdowns (hunt_id, thief, target, key_n, stake, offered, drop_id)
  values (hunt, uid, p_target, 0, public.showdown_stake(), kinds, d.id)
  returning * into s;
  perform public.road_news(uid, 'showdown',
    '⚔️ ' || (select username from public.profiles where id = uid) || ' challenged ' || (select username from public.profiles where id = p_target) || ' to a duel at the supply drop!');
  return jsonb_build_object('ok', true, 'showdown', public.showdown_view(s, uid));
end;
$$;

-- How a drop duel ends (showdown_end hands drop showdowns here)
create or replace function public.drop_duel_end(p_id bigint, p_how text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  s public.showdowns%rowtype;
  thief_name text;
  target_name text;
  landed jsonb;
begin
  select * into s from public.showdowns where id = p_id for update;
  if s.id is null or s.drop_id is null or s.status not in ('challenged', 'running', 'fight') then
    return;
  end if;
  select username into thief_name from public.profiles where id = s.thief;
  select username into target_name from public.profiles where id = s.target;
  if p_how = 'stolen' then
    perform public.apply_coin_change(s.thief, s.stake, 'earn', 'Won a duel at the supply drop: stake back', 'showdown:' || s.id);
    update public.drop_runs set solved = 0, kind = null, puzzle = null, solution = null, started_at = null, tries = 0, thrown_at = null
     where drop_id = s.drop_id and user_id = s.target;
    landed := public.drop_throw(s.target, s.drop_id);
    update public.showdowns set status = 'stolen', winner = s.thief, ended_at = now(),
           thrown = case when not coalesce((landed ->> 'saved')::boolean, false) then jsonb_build_object('lng', landed -> 'lng', 'lat', landed -> 'lat') end
     where id = s.id;
    insert into public.hunt_events (hunt_id, user_id, kind, text)
    values (s.hunt_id, s.thief, 'drop_duel', '⚔️ ' || thief_name || ' beat ' || target_name || ' in a duel at the supply drop: ' || target_name || ' lost their puzzles and was thrown 2 km away!');
  elsif p_how = 'defended' then
    perform public.apply_coin_change(s.target, s.stake, 'earn', 'Won a duel at the supply drop: ' || thief_name || '''s stake', 'showdown:' || s.id);
    update public.drop_runs set solved = 0, kind = null, puzzle = null, solution = null, started_at = null, tries = 0, thrown_at = null
     where drop_id = s.drop_id and user_id = s.thief;
    landed := public.drop_throw(s.thief, s.drop_id);
    update public.showdowns set status = 'defended', winner = s.target, ended_at = now(),
           thrown = case when not coalesce((landed ->> 'saved')::boolean, false) then jsonb_build_object('lng', landed -> 'lng', 'lat', landed -> 'lat') end
     where id = s.id;
    insert into public.hunt_events (hunt_id, user_id, kind, text)
    values (s.hunt_id, s.target, 'drop_duel', '🛡️ ' || target_name || ' won the duel at the supply drop: ' || thief_name || ' lost their puzzles and was thrown 2 km away!');
  elsif p_how = 'escaped' then
    perform public.apply_coin_change(s.thief, s.stake, 'earn', 'Showdown stake back: they ran', 'showdown:' || s.id);
    update public.showdowns set status = 'escaped', ended_at = now() where id = s.id;
    insert into public.hunt_events (hunt_id, user_id, kind, text)
    values (s.hunt_id, s.target, 'escaped', '🏃 ' || target_name || ' ran from ' || thief_name || '''s duel at the supply drop and got away!');
  end if;
end;
$$;

-- showdown_end: a drop duel goes to drop_duel_end
do $$
declare
  src text := pg_get_functiondef('public.showdown_end(bigint,text)'::regprocedure);
  find text := '  select username into thief_name from public.profiles where id = s.thief;';
  hit integer := (length(src) - length(replace(src, find, ''))) / length(find);
begin
  if hit <> 1 then
    raise exception 'showdown_end: expected one match, found %', hit;
  end if;
  execute replace(src, find, '  if s.drop_id is not null then' || chr(10) || '    perform public.drop_duel_end(s.id, p_how);' || chr(10) || '    return;' || chr(10) || '  end if;' || chr(10) || find);
end;
$$;

-- showdown_view: which drop, and the loser of a drop duel learns where they landed
do $$
declare
  src text := pg_get_functiondef('public.showdown_view(showdowns,uuid)'::regprocedure);
  a text := '''keyN'', s.key_n, ''stake''';
  b text := '''thrown'', case when p_user = s.thief then s.thrown end';
begin
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 or (length(src) - length(replace(src, b, ''))) / length(b) <> 1 then
    raise exception 'showdown_view: unexpected text';
  end if;
  src := replace(src, a, '''keyN'', s.key_n, ''dropId'', s.drop_id, ''dropWonder'', (select x.wonder from public.hunt_drops x where x.id = s.drop_id), ''stake''');
  src := replace(src, b, '''thrown'', case when (p_user = s.thief and s.status = ''defended'') or (p_user = s.target and s.status = ''stolen'' and s.drop_id is not null) then s.thrown end');
  execute src;
end;
$$;

-- The broadcast: the drop now (where, what, who's working on it) and which showdowns are at a drop
do $$
declare
  src text := pg_get_functiondef('public.broadcast_state(uuid,uuid)'::regprocedure);
  a text := '''keyN'', s.key_n, ''status''';
  b text := '''now'', now(),' || chr(10) || '    ''events''';
begin
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 or (length(src) - length(replace(src, b, ''))) / length(b) <> 1 then
    raise exception 'broadcast_state: unexpected text';
  end if;
  src := replace(src, a, '''keyN'', s.key_n, ''dropId'', s.drop_id, ''status''');
  src := replace(src, b, '''drop'', (select jsonb_build_object(''id'', d.id, ''wonder'', d.wonder, ''lng'', d.lng, ''lat'', d.lat, ''place'', d.place_name,
        ''landsAt'', d.lands_at, ''endsAt'', d.ends_at, ''claimedAt'', d.claimed_at,
        ''claimedBy'', (select username from public.profiles where id = d.claimed_by),
        ''racers'', coalesce((select jsonb_agg(jsonb_build_object(''name'', pr.username, ''solved'', r.solved) order by r.solved desc)
                               from public.drop_runs r join public.profiles pr on pr.id = r.user_id
                              where r.drop_id = d.id and (r.solved > 0 or r.puzzle is not null)), ''[]''::jsonb))
      from public.hunt_drops d
     where d.hunt_id = h.id and ((d.claimed_at is null and d.ends_at > now()) or d.claimed_at > now() - interval ''2 minutes'')
     order by d.id desc limit 1),
    ' || b);
  execute src;
end;
$$;

revoke execute on function public.drop_duel_blocked(bigint, uuid, uuid), public.drop_duel_end(bigint, text) from public, anon, authenticated;
revoke execute on function public.drop_targets(), public.drop_challenge(uuid) from public, anon;
grant execute on function public.drop_targets(), public.drop_challenge(uuid) to authenticated;

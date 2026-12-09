-- The broadcast in a big hunt (owner, 9 Dec 2026: "If we have 1000 users…", "Yes, do that"). broadcast_state sent every
-- hunter with everything (their look, weather, vehicle, session, trial) every 4 s, and broadcast_motion everyone's motion
-- every second. Now, given the hunter followed (p_follow):
--   - broadcast_state: everything for the top 30 and the one followed; for everyone else only who and where (`slim`),
--     drawn as a plain dot in the crowd. Still everyone, so the board can say how many and where the followed one ranks.
--   - broadcast_motion: the motion and scenes of the top 30 and the one followed only (the crowd's dots move with their
--     saved spot, every 4 s).
-- New two-argument versions, made from the live ones (patched, the rest unchanged); the one-argument ones now call them
-- (a broadcast page still open from before keeps working).
do $$
declare d text; a int; b int;
begin
  -- ---- broadcast_state(p_hunt, p_follow)
  d := pg_get_functiondef('public.broadcast_state(uuid)'::regprocedure);
  d := replace(d, 'FUNCTION public.broadcast_state(p_hunt uuid)', 'FUNCTION public.broadcast_state(p_hunt uuid, p_follow uuid)');
  a := strpos(d, $a$'hunters', coalesce(($a$);
  b := strpos(d, $a$'domes', coalesce(($a$);
  if a = 0 or b = 0 or b < a or strpos(d, 'p_follow uuid') = 0 then
    raise exception 'broadcast_state not as expected';
  end if;
  d := substr(d, 1, a - 1) || $a$'hunters', coalesce((
      select jsonb_agg(case when r.rk <= 30 or r.user_id = p_follow then jsonb_build_object(
          'id', r.user_id, 'name', pr.username, 'look', pr.avatar, 'keysHeld', r.keys_held, 'place', r.place,
          'lastKeyAt', r.last_key_at,
          'lng', case when cl.hidden then null else pp.lng end,
          'lat', case when cl.hidden then null else pp.lat end,
          'mode', pp.mode, 'seenAt', pp.updated_at, 'restingSince', pp.resting_since,
          'session', (select ps.session_id from public.player_sessions ps where ps.user_id = r.user_id),
          'weather', (select jsonb_build_object('kind', w.kind, 'heavy', w.heavy, 'temp', w.temp)
                        from public.weather_cells w
                       where w.cell = public.weather_cell(pp.lng, pp.lat) and w.expires_at > now() - interval '30 minutes'),
          'parked', (select jsonb_build_object('kind', v.kind, 'lng', v.lng, 'lat', v.lat,
              'why', case when v.kind <> 'bicycle' and v.tyre <= 0 then 'flat' when v.kind <> 'bicycle' and v.fuel <= 0 then 'fuel' else 'left' end, 'wheel', v.flat_wheel, 'since', v.stranded_at)
            from public.player_vehicles v
           where v.user_id = r.user_id and v.stranded_at is not null and v.impounded_at is null and v.lng is not null
           order by v.stranded_at desc limit 1),
          'helper', (select v.flat_helper from public.player_vehicles v where v.user_id = r.user_id and v.flat_helper is not null limit 1),
          'inTrial', exists (select 1 from public.trial_attempts t where t.hunt_id = h.id and t.user_id = r.user_id and t.status = 'active'))
        else jsonb_build_object(
          'id', r.user_id, 'name', pr.username, 'keysHeld', r.keys_held, 'place', r.place, 'lastKeyAt', r.last_key_at,
          'lng', case when cl.hidden then null else pp.lng end,
          'lat', case when cl.hidden then null else pp.lat end,
          'mode', pp.mode, 'seenAt', pp.updated_at, 'slim', true) end
        order by r.rk)
        from (select p.user_id, p.keys_held, p.place, p.last_key_at,
                     row_number() over (order by p.place nulls last, p.keys_held desc, p.last_key_at nulls last, p.joined_at) as rk
                from public.hunt_players p where p.hunt_id = h.id) r
        join public.profiles pr on pr.id = r.user_id
        left join public.player_positions pp on pp.user_id = r.user_id
        cross join lateral (select public.wonder_cloaked(r.user_id, h.id) as hidden) cl), '[]'::jsonb),
    $a$ || substr(d, b);
  execute d;

  -- ---- broadcast_motion(p_hunt, p_follow)
  d := pg_get_functiondef('public.broadcast_motion(uuid)'::regprocedure);
  d := replace(d, 'FUNCTION public.broadcast_motion(p_hunt uuid)', 'FUNCTION public.broadcast_motion(p_hunt uuid, p_follow uuid)');
  d := replace(d, $a$declare
  now_ms bigint$a$, $a$declare
  shown uuid[] := array(select p.user_id from public.hunt_players p where p.hunt_id = p_hunt
                         order by p.place nulls last, p.keys_held desc, p.last_key_at nulls last, p.joined_at limit 30)
                  || p_follow;
  now_ms bigint$a$);
  d := replace(d, $a$where m.way_id is not null$a$, $a$where m.user_id = any(shown) and m.way_id is not null$a$);
  d := replace(d, $a$where s.started_ms > now_ms$a$, $a$where s.user_id = any(shown) and s.started_ms > now_ms$a$);
  if strpos(d, 'p_follow uuid') = 0 or strpos(d, 'm.user_id = any(shown)') = 0 or strpos(d, 's.user_id = any(shown)') = 0 then
    raise exception 'broadcast_motion not as expected';
  end if;
  execute d;
end $$;

create or replace function public.broadcast_state(p_hunt uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$ select public.broadcast_state(p_hunt, null::uuid) $$;
create or replace function public.broadcast_motion(p_hunt uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$ select public.broadcast_motion(p_hunt, null::uuid) $$;

revoke execute on function public.broadcast_state(uuid, uuid) from public, anon;
revoke execute on function public.broadcast_motion(uuid, uuid) from public, anon;
grant execute on function public.broadcast_state(uuid, uuid) to authenticated;
grant execute on function public.broadcast_motion(uuid, uuid) to authenticated;

-- 4 Dec 2026 (owner: "I like the other card… it shows each time it takes to get each key. I just want to show the prize
-- on the card and be able to share it"): the same recap as hunt_recap, for one hunter, so the server can draw their share
-- card (each key's time, medals). Server only: no player can call it.
set lock_timeout = '8s';

create or replace function public.hunt_recap_for(p_hunt uuid, p_user uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  h public.hunts%rowtype;
  hp public.hunt_players%rowtype;
begin
  select * into h from public.hunts where id = p_hunt and published;
  select * into hp from public.hunt_players where hunt_id = p_hunt and user_id = p_user;
  if h.id is null or hp.user_id is null then
    return null;
  end if;
  return jsonb_build_object(
    'title', h.title, 'prize', h.prize, 'winners', h.winners, 'place', hp.place, 'keys', public.real_keys(p_hunt),
    'keysHeld', public.keys_in(p_hunt, hp.keys_held), 'joinedAt', hp.joined_at, 'finishedAt', hp.finished_at,
    'hunters', (select count(*) from public.hunt_players where hunt_id = p_hunt),
    'perKey', coalesce((
      select jsonb_agg(jsonb_build_object('key', x.key_no, 'at', x.ended_at,
               'minutes', round((extract(epoch from x.ended_at - coalesce(x.prev, hp.joined_at)) / 60)::numeric, 1),
               'tries', (select count(*) from public.trial_attempts a where a.hunt_id = p_hunt and a.user_id = p_user
                          and public.stop_key(p_hunt, a.key_n) = x.key_no))
             order by x.key_no)
        from (select public.stop_key(p_hunt, a.key_n) as key_no, a.ended_at, lag(a.ended_at) over (order by a.key_n) as prev
                from public.trial_attempts a join public.hunt_keys s on s.hunt_id = a.hunt_id and s.n = a.key_n
               where a.hunt_id = p_hunt and a.user_id = p_user and a.status = 'passed' and not s.relay) x), '[]'::jsonb),
    'medals', coalesce((select jsonb_agg(jsonb_build_object('kind', b.kind, 'key', public.stop_key(p_hunt, b.key_n), 'coins', b.coins, 'rival', b.rival) order by b.at)
                          from public.hunt_bonuses b where b.hunt_id = p_hunt and b.user_id = p_user), '[]'::jsonb),
    'bonusCoins', coalesce((select sum(coins) from public.hunt_bonuses b where b.hunt_id = p_hunt and b.user_id = p_user), 0),
    'roadEvents', (select count(*) from public.road_events e where e.hunt_id = p_hunt and e.user_id = p_user and e.resolved_at is not null));
end;
$function$;

revoke execute on function public.hunt_recap_for(uuid, uuid) from public, anon, authenticated;
grant execute on function public.hunt_recap_for(uuid, uuid) to service_role;

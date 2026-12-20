-- The Homeward Feather, like the Carpet of Kings, carries only the player: a rental must be returned first.
do $do$
declare
  src text := pg_get_functiondef('public.home_feather(uuid)'::regprocedure);
  pat text := '  if exists \(select 1 from public\.transit_trips where user_id = p_user and ended_at is null\) then';
begin
  if regexp_count(src, pat) <> 1 then raise exception 'home_feather: no match'; end if;
  src := regexp_replace(src, pat, $r$  if exists (select 1 from public.vehicle_rentals where user_id = p_user and ended_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'rental'); -- like the Carpet: it carries only you
  end if;
  if exists (select 1 from public.transit_trips where user_id = p_user and ended_at is null) then$r$);
  execute src;
end;
$do$;

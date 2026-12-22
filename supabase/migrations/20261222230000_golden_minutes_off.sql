-- Golden minutes are switched off (owner, 22 Dec 2026: "remove the golden timer logic. It is not useful").
-- Both helpers now always say "no golden minutes", so the hunt feed sends no golden times,
-- the detector keeps its normal reach and no key pays the +50 golden bonus.
-- Old golden medals in hunt_bonuses are left alone (past hunt cards still show them).

create or replace function public.golden_until(h public.hunts)
 returns timestamp with time zone
 language sql
 stable
 set search_path to ''
as $function$
  select null::timestamptz;
$function$;

create or replace function public.golden_next(h public.hunts)
 returns timestamp with time zone
 language sql
 stable
 set search_path to ''
as $function$
  select null::timestamptz;
$function$;

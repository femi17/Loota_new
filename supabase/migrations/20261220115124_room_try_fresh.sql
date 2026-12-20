-- The quarter's and the Djinn's room puzzles say when a new puzzle is being made ('fresh'), so an armed Sands of Time
-- or Owl Feather is only taken by a new puzzle, not by a reload of one under way (20 Dec 2026).
do $do$
declare
  src text;
  n integer;
begin
  src := pg_get_functiondef('public.house_room_try(uuid,uuid,integer)'::regprocedure);
  n := regexp_count(src, 'return jsonb_build_object\(''ok'', true, ''try'', 0\);') + regexp_count(src, 'return jsonb_build_object\(''ok'', true, ''try'', v\.tries \+ 1\);');
  if n <> 2 then raise exception 'house_room_try: % matches', n; end if;
  src := regexp_replace(src, 'return jsonb_build_object\(''ok'', true, ''try'', 0\);', $r$return jsonb_build_object('ok', true, 'try', 0, 'fresh', true);$r$);
  src := regexp_replace(src, 'return jsonb_build_object\(''ok'', true, ''try'', v\.tries \+ 1\);', $r$return jsonb_build_object('ok', true, 'try', v.tries + 1, 'fresh', true);$r$);
  execute src;

  src := pg_get_functiondef('public.djinn_world_room_try(uuid,integer)'::regprocedure);
  n := regexp_count(src, 'return jsonb_build_object\(''ok'', true, ''try'', 0, ''wager'', h\.wager_id\);') + regexp_count(src, 'return jsonb_build_object\(''ok'', true, ''try'', v\.tries \+ 1, ''wager'', h\.wager_id\);');
  if n <> 2 then raise exception 'djinn_world_room_try: % matches', n; end if;
  src := regexp_replace(src, 'return jsonb_build_object\(''ok'', true, ''try'', 0, ''wager'', h\.wager_id\);', $r$return jsonb_build_object('ok', true, 'try', 0, 'wager', h.wager_id, 'fresh', true);$r$);
  src := regexp_replace(src, 'return jsonb_build_object\(''ok'', true, ''try'', v\.tries \+ 1, ''wager'', h\.wager_id\);', $r$return jsonb_build_object('ok', true, 'try', v.tries + 1, 'wager', h.wager_id, 'fresh', true);$r$);
  execute src;
end;
$do$;

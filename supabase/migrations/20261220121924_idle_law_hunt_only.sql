-- The standing-still arrest only happens during a live hunt (owner, 20 Dec 2026: "The lock up should only happen when a
-- hunt has started, and they are still waiting, not in free roam"). The minutes count from the later of: when they
-- stopped, when the hunt started, and (a hunt that pauses overnight) 9 am Lagos today. Finished hunters are free.
do $mig$
declare
  def text := pg_get_functiondef('public.idle_law(boolean)'::regprocedure);
  old_decl text := E'  served double precision;\nbegin';
  new_decl text := E'  served double precision;\n  counts_from timestamptz;\nbegin';
  old_mins text := E'  mins := extract(epoch from now() - p.still_since) / 60;';
  new_mins text := E'  select max(greatest(h.starts_at, case when not h.all_day then (date_trunc(''day'', now() at time zone ''Africa/Lagos'') + interval ''9 hours'') at time zone ''Africa/Lagos'' end))\n    into counts_from\n    from public.hunt_players hp join public.hunts h on h.id = hp.hunt_id\n   where hp.user_id = uid and hp.finished_at is null and public.hunt_phase(h) = ''live'';\n  if counts_from is null then\n    return jsonb_build_object(''state'', ''ok'', ''impounded'', public.impounded_list(uid)); -- free roam: no arrest\n  end if;\n  mins := extract(epoch from now() - greatest(p.still_since, counts_from)) / 60;';
begin
  if (length(def) - length(replace(def, old_decl, ''))) / length(old_decl) <> 1 then raise exception 'decl match'; end if;
  if (length(def) - length(replace(def, old_mins, ''))) / length(old_mins) <> 1 then raise exception 'mins match'; end if;
  def := replace(replace(def, old_decl, new_decl), old_mins, new_mins);
  execute def;
end
$mig$;

-- Danieleffanga was arrested in free roam (the hunt hadn't started): set free.
update public.idle_arrests set released_at = now() where id = 'bae2c3ce-4546-46dd-94f8-ed50ed9f2f6f' and released_at is null;
update public.player_positions set still_since = 'infinity', on_main_road = false where user_id = '96cd8a27-3562-49c8-a6b6-1a66ed67e4ec';

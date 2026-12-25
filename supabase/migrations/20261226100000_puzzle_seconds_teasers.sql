-- puzzle_seconds() kept the same as PUZZLE_SECONDS in src/game/puzzles/index.ts: Brain Teasers (26 Dec 2026) have
-- 75/90/120 seconds; Number Match (25 Dec 2026) takes the default 60/75/90.
do $$
declare
  def text;
  pat text := $p$    when 'ladder' then array[60, 75, 90]$p$;
begin
  def := pg_get_functiondef('public.puzzle_seconds(text, integer)'::regprocedure);
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'puzzle_seconds: ladder line not found once';
  end if;
  execute replace(def, pat, pat || E'\n    when ''teasers'' then array[75, 90, 120]');
end $$;

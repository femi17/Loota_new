-- Guess the flag and Guess the logo are typed now, not picked from four (owner, 21 Dec 2026: "there should be no
-- option… users should enter the answer themselves"). Typing a country or a brand takes longer than a tap: 10 seconds
-- more at each level (30/40/50 → 40/50/60). Kept the same as PUZZLE_SECONDS in src/game/puzzles/index.ts.
create or replace function public.puzzle_seconds(p_kind text, p_level integer)
 returns integer
 language sql
 immutable
 set search_path to ''
as $function$
  select (case p_kind
    when 'flags' then array[40, 50, 60]
    when 'brands' then array[40, 50, 60]
    when 'grammar' then array[45, 60, 75]
    when 'algebra' then array[60, 75, 90]
    when 'vowels' then array[60, 90, 120]
    when 'countries' then array[60, 75, 90]
    when 'sudoku' then array[60, 60, 60]
    when 'tornmap' then array[75, 90, 90]
    when 'chain' then array[60, 75, 90]
    when 'ladder' then array[60, 75, 90]
    else array[60, 75, 90]
  end)[greatest(1, least(3, coalesce(p_level, 1)))]
$function$;

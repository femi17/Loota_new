-- Batch 2 of the after-Christmas puzzles (owner, 26 Dec 2026): crossword, logic grid and the boards that need
-- more or less time than the default 60/75/90, the same as PUZZLE_SECONDS in src/game/puzzles/index.ts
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
    when 'acronyms' then array[75, 105, 150]
    when 'sudoku' then array[60, 60, 60]
    when 'tornmap' then array[75, 90, 90]
    when 'chain' then array[60, 75, 90]
    when 'ladder' then array[60, 75, 90]
    when 'teasers' then array[75, 90, 120]
    when 'capitals' then array[45, 60, 75]
    when 'opposites' then array[45, 60, 75]
    when 'decode' then array[75, 90, 120]
    when 'rebus' then array[75, 90, 105]
    when 'riddles' then array[75, 90, 105]
    when 'hidden' then array[75, 90, 105]
    when 'crossword' then array[75, 90, 120]
    when 'logic' then array[90, 105, 120]
    when 'nonogram' then array[75, 90, 120]
    when 'scales' then array[45, 60, 75]
    when 'floor' then array[45, 60, 75]
    else array[60, 75, 90]
  end)[greatest(1, least(3, coalesce(p_level, 1)))]
$function$;

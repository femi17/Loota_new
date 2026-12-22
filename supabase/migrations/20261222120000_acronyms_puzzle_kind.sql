-- Acronyms (owner, 22 Dec 2026): a new puzzle kind for supply drops, duels, quarters' rooms and Djinn rooms; the
-- Owl Feather now also helps Lost Vowels (a heart more) and Acronyms (each word's first letter).
-- puzzle_seconds(): Acronyms gets its own time, at the end.
-- key_puzzle_kind() and random_puzzle_kind() are left alone: changing their lists would reshuffle every hunt's keys.
alter table public.trial_attempts drop constraint trial_attempts_kind_check;
alter table public.trial_attempts add constraint trial_attempts_kind_check check (kind = any (array['quiz','sentries','route','adire','tornmap','sudoku','threads','plots','patchwork','vowels','grammar','algebra','countries','flags','brands','chain','ladder','acronyms']));
alter table public.hunt_keys drop constraint hunt_keys_trial_kind_check;
alter table public.hunt_keys add constraint hunt_keys_trial_kind_check check (trial_kind = any (array['quiz','sentries','route','adire','tornmap','sudoku','threads','plots','patchwork','vowels','grammar','algebra','countries','flags','brands','chain','ladder','puzzle','acronyms']));

create or replace function public.aid_take(p_user uuid, p_kind text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  s boolean;
  o boolean;
begin
  update public.player_boosts set sands_armed = false where user_id = p_user and sands_armed returning true into s;
  if p_kind in ('grammar', 'flags', 'brands', 'vowels', 'acronyms') then
    update public.player_boosts set owl_armed = false where user_id = p_user and owl_armed returning true into o;
  end if;
  return jsonb_build_object('sands', coalesce(s, false), 'owl', coalesce(o, false));
end;
$function$;

-- The duels' and the supply drops' kinds: Acronyms added to each list (the functions rewritten in place).
do $$
declare
  f text;
  d text;
  n text;
  old_duel text := $q$array['flags', 'brands', 'grammar', 'algebra', 'countries', 'vowels', 'chain', 'ladder']$q$;
  new_duel text := $q$array['flags', 'brands', 'grammar', 'algebra', 'countries', 'vowels', 'chain', 'ladder', 'acronyms']$q$;
  old_drop text := $q$array['grammar', 'algebra', 'countries', 'flags', 'brands', 'vowels', 'route', 'threads', 'sudoku', 'chain', 'ladder']$q$;
  new_drop text := $q$array['grammar', 'algebra', 'countries', 'flags', 'brands', 'vowels', 'route', 'threads', 'sudoku', 'chain', 'ladder', 'acronyms']$q$;
begin
  foreach f in array array['public.showdown_challenge(uuid)', 'public.drop_challenge(uuid)', 'public.drop_make(uuid,text)'] loop
    d := pg_get_functiondef(f::regprocedure);
    n := replace(replace(d, old_duel, new_duel), old_drop, new_drop);
    if n = d then raise exception 'kinds list not found in %', f; end if;
    execute n;
  end loop;
end $$;

-- Acronyms' time after all (measured: NAFDAC alone is 60 letters to type), so the hand needs at most half of it;
-- the same as PUZZLE_SECONDS in index.ts.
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
    else array[60, 75, 90]
  end)[greatest(1, least(3, coalesce(p_level, 1)))]
$function$;

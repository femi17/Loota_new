-- Owner, 18 Dec 2026: "make sure no question is repeated to other players or if a player missed a question and come
-- back, they do not get the same question again."

-- 1. Every puzzle item a player has had in a box or lock, kept for good (the box's own row is replaced at each try,
--    so the try before last was forgotten and could come back).
create table if not exists public.puzzles_seen (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  item text not null,
  seen_at timestamptz not null default now(),
  primary key (user_id, item)
);
alter table public.puzzles_seen enable row level security;
create index if not exists puzzles_seen_kind on public.puzzles_seen (user_id, kind);
-- What the other hunters at the same hunt have had (to give each a different one)
create index if not exists house_room_puzzles_hunt_kind on public.house_room_puzzles (hunt_id, kind, started_at desc);

-- 2. Bank questions: never one this player has had (no "the one they saw longest ago" any more), never one already in
--    this trial; of the rest, the one the fewest players have had, at the level asked on a tie. One being handed to
--    another player this very moment is skipped. A player who has had them all gets sums instead.
do $$
declare
  def text := pg_get_functiondef('public.make_classic_question(text, integer, bigint[])'::regprocedure);
  pos integer := position('  -- From the bank' in def);
begin
  if pos = 0 then
    raise exception 'make_classic_question: bank section not found';
  end if;
  execute left(def, pos - 1) || $body$  -- From the bank, in play only (owner, 18 Dec 2026): never one this player has had, never one already in
  -- this trial; of the rest, the one the fewest players have had (a fresh one first), at the level asked on a tie, so
  -- hunters side by side get different questions. "general" is the mix of the categories in it. A player who has had
  -- every one gets sums instead.
  select t.* into q from public.trial_questions t
   where t.status = 'live' and t.difficulty <= p_difficulty and not (t.id = any (p_used))
     and case when p_category = 'general'
              then t.category in (select qc.id from public.question_categories qc where qc.in_mix)
              else t.category = p_category end
     and (uid is null or not exists (select 1 from public.questions_seen s where s.user_id = uid and s.question_id = t.id))
   order by t.served, (t.difficulty = p_difficulty) desc, random()
   limit 1
   for update of t skip locked;
  if not found then
    return public.make_classic_question('maths', p_difficulty);
  end if;
  update public.trial_questions set served = served + 1 where id = q.id;
  if uid is not null then
    insert into public.questions_seen (user_id, question_id) values (uid, q.id)
    on conflict (user_id, question_id) do update set seen_at = now();
  end if;
  return public.build_question(q.prompt, q.choices[q.answer + 1], q.choices[1:q.answer] || q.choices[q.answer + 2:])
         || jsonb_build_object('bank_id', q.id);
end;
$function$
$body$;
end;
$$;

-- 3. The made-up games (unscramble, odd one out, memory, count, numbers, logic): made again until it's one this player
--    hasn't had (kept in sums_seen, as the sums are), else sums instead. Unscramble and odd one out are judged by their
--    answer (the same word mixed another way is the same question).
create or replace function public.fresh_generated(p_kind text, p_level integer)
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  q jsonb;
  correct text;
  seen_key text;
begin
  for tries in 1..15 loop
    q := case p_kind
      when 'count' then public.count_question(p_level)
      when 'memory_number' then public.memory_number_question(p_level)
      when 'memory' then public.memory_question()
      when 'oddone' then public.oddone_question(false)
      when 'oddone_ng' then public.oddone_question(true)
      when 'scramble' then public.scramble_question()
      else public.logic_question(p_level) end;
    if uid is null then
      return q;
    end if;
    correct := q -> 'choices' ->> (q ->> 'answer')::integer;
    seen_key := p_kind || ':' || case when p_kind in ('scramble', 'oddone', 'oddone_ng') then correct
                                      else coalesce(q ->> 'prompt', '') || '|' || coalesce(q ->> 'show', '') || '|' || correct end;
    if not exists (select 1 from public.sums_seen s where s.user_id = uid and s.prompt = seen_key) then
      insert into public.sums_seen (user_id, prompt) values (uid, seen_key) on conflict do nothing;
      return q;
    end if;
  end loop;
  return public.make_classic_question('maths', p_level);
end;
$$;

create or replace function public.make_question(p_category text, p_difficulty integer, p_used bigint[] default '{}'::bigint[])
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  r double precision := random();
  d integer := least(3, greatest(1, coalesce(p_difficulty, 1)) + 1); -- one level up: the old level 1 was too easy
begin
  if p_category = 'logic' then
    return public.fresh_generated('logic', d);
  elsif p_category = 'maths' then
    if r < 0.25 then
      return public.fresh_generated('count', d);
    elsif r < 0.45 then
      return public.fresh_generated('memory_number', d);
    end if;
  elsif p_category = 'sequences' then
    if r < 0.35 then
      return public.fresh_generated('memory_number', d);
    end if;
  elsif p_category = 'general' then
    if d < 3 and r < 0.15 then
      return public.fresh_generated('memory', d);
    elsif d < 3 and r < 0.3 then
      return public.fresh_generated('oddone', d);
    elsif random() < 0.125 then
      return public.fresh_generated('logic', d);
    end if;
  elsif p_category = 'nigeria' then
    if r < 0.2 then
      return public.fresh_generated('scramble', d);
    elsif d < 3 and r < 0.35 then
      return public.fresh_generated('oddone_ng', d);
    end if;
  end if;
  return public.make_classic_question(p_category, d, p_used);
end;
$$;

revoke all on function public.fresh_generated(text, integer) from public, anon, authenticated;

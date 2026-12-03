-- 3 Dec 2026 (owner: "every day… remove questions that have been served and replace them with newer ones… write a
-- logic that checks and refills it"):
--   * make_classic_question: in play only; "general" is the mix of every in_mix category; a player gets a question
--     they haven't seen before one they have; each serve is counted;
--   * rotate_questions(): each night, retire the most-served (their answers get around), top each pool up from stock;
--   * question_stock(): the owner tools' table, with how many days the stock lasts;
--   * opentdb_step(): refills the stock from the Open Trivia Database (CC BY-SA 4.0, free, no key), one request at a time.
set lock_timeout = '8s';

create or replace function public.make_classic_question(p_category text, p_difficulty integer, p_used bigint[] default '{}'::bigint[])
 returns jsonb language plpgsql set search_path to ''
as $function$
declare
  a int; b int; c int; ans bigint; step int; r double precision;
  q_text text;
  wrong_by int;
  q public.trial_questions%rowtype;
  uid uuid := auth.uid();
  cat text := p_category;
begin
  if p_category in ('maths', 'sequences') then
    for tries in 1..30 loop
      r := random();
      wrong_by := (array[1, 2, 10])[1 + floor(random() * 3)::integer]; -- wrong answers close, or a ten off
      if p_category = 'maths' and p_difficulty <= 1 then
        if r < 0.35 then
          a := 11 + floor(random() * 79); b := 11 + floor(random() * 79); q_text := a || ' + ' || b; ans := a + b;
        elsif r < 0.65 then
          a := 30 + floor(random() * 70); b := 11 + floor(random() * (a - 15)); q_text := a || ' − ' || b; ans := a - b;
        elsif r < 0.85 then
          a := 2 + floor(random() * 8); b := 3 + floor(random() * 10); q_text := a || ' × ' || b; ans := a * b;
        else
          a := 2 * (10 + floor(random() * 90)); q_text := 'Half of ' || a; ans := a / 2;
        end if;
      elsif p_category = 'maths' and p_difficulty = 2 then
        if r < 0.3 then
          a := 100 + floor(random() * 400); b := 11 + floor(random() * 89); q_text := a || ' + ' || b; ans := a + b;
        elsif r < 0.55 then
          a := 100 + floor(random() * 300); b := 11 + floor(random() * 89); q_text := a || ' − ' || b; ans := a - b;
        elsif r < 0.8 then
          a := 3 + floor(random() * 7); b := 11 + floor(random() * 15); q_text := a || ' × ' || b; ans := a * b;
        elsif r < 0.9 then
          a := 10 * (4 + floor(random() * 96)); q_text := '10% of ' || a; ans := a / 10;
        else
          a := 2 * (20 + floor(random() * 230)); q_text := 'Half of ' || a; ans := a / 2;
        end if;
      elsif p_category = 'maths' then
        if r < 0.3 then
          a := 11 + floor(random() * 79); b := 11 + floor(random() * 79); c := 11 + floor(random() * 79);
          q_text := a || ' + ' || b || ' + ' || c; ans := a + b + c;
        elsif r < 0.55 then
          a := 3 + floor(random() * 7); b := 12 + floor(random() * 38); q_text := a || ' × ' || b; ans := a * b;
        elsif r < 0.75 then
          a := 4 * (5 + floor(random() * 95)); q_text := '25% of ' || a; ans := a / 4;
        else
          a := 200 + floor(random() * 800); b := 50 + floor(random() * (a - 60)); q_text := a || ' − ' || b; ans := a - b;
        end if;
      else
        -- What comes next? Four numbers, the fifth to find
        if p_difficulty <= 1 and r < 0.6 then
          a := 1 + floor(random() * 40); step := 2 + floor(random() * 9);
          q_text := a || ', ' || (a + step) || ', ' || (a + 2 * step) || ', ' || (a + 3 * step); ans := a + 4 * step;
        elsif p_difficulty <= 1 then
          a := 60 + floor(random() * 60); step := 2 + floor(random() * 8);
          q_text := a || ', ' || (a - step) || ', ' || (a - 2 * step) || ', ' || (a - 3 * step); ans := a - 4 * step;
        elsif p_difficulty = 2 and r < 0.6 then
          a := 1 + floor(random() * 99); step := 11 + floor(random() * 15);
          q_text := a || ', ' || (a + step) || ', ' || (a + 2 * step) || ', ' || (a + 3 * step); ans := a + 4 * step;
        elsif p_difficulty = 2 then
          a := 1 + floor(random() * 15); q_text := a || ', ' || (2 * a) || ', ' || (4 * a) || ', ' || (8 * a); ans := 16 * a;
        elsif r < 0.5 then
          -- the steps grow by one: 5, 7, 10, 14 → 19
          a := 1 + floor(random() * 50); step := 1 + floor(random() * 6);
          q_text := a || ', ' || (a + step) || ', ' || (a + 2 * step + 1) || ', ' || (a + 3 * step + 3); ans := a + 4 * step + 6;
        else
          -- up one step, back another, in turn: 3, 8, 6, 11 → 9
          a := 1 + floor(random() * 40); step := 3 + floor(random() * 7); c := 1 + floor(random() * (step - 1));
          q_text := a || ', ' || (a + step) || ', ' || (a + step - c) || ', ' || (a + 2 * step - c); ans := a + 2 * step - 2 * c;
        end if;
        q_text := 'What comes next? ' || q_text || ', …';
        wrong_by := greatest(1, least(wrong_by, 2 + floor(random() * 3)::integer));
      end if;
      if p_category = 'maths' then
        q_text := q_text || ' = ?';
      end if;
      wrong_by := greatest(1, least(wrong_by, ans::integer / 4)); -- no wrong answers below nought
      exit when uid is null or not exists (select 1 from public.sums_seen s where s.user_id = uid and s.prompt = q_text);
    end loop;
    if uid is not null then
      insert into public.sums_seen (user_id, prompt) values (uid, q_text)
      on conflict (user_id, prompt) do update set seen_at = now();
    end if;
    return public.build_question(q_text, ans::text, public.near_numbers(ans, wrong_by));
  end if;

  -- From the bank, in play only. "general" is the mix: a category first (one with a question this player hasn't seen,
  -- if there is one), then the question. Never one already in this trial; one this player hasn't seen before one they
  -- have, at the level asked if possible; else the one they saw longest ago.
  if p_category = 'general' then
    select t.category into cat from public.trial_questions t
      join public.question_categories qc on qc.id = t.category and qc.in_mix
      left join public.questions_seen s on s.question_id = t.id and s.user_id = uid
     where t.status = 'live' and t.difficulty <= p_difficulty and not (t.id = any (p_used))
     group by t.category
     order by bool_or(s.question_id is null) desc, random() limit 1;
    cat := coalesce(cat, 'general');
  end if;
  select t.* into q from public.trial_questions t
    left join public.questions_seen s on s.question_id = t.id and s.user_id = uid
   where t.category = cat and t.status = 'live' and t.difficulty <= p_difficulty and not (t.id = any (p_used))
   order by (s.question_id is null) desc, (t.difficulty = p_difficulty) desc, s.seen_at nulls first, random() limit 1;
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
$function$;

-- Each night: retire the most-served questions in play (only as many as the stock can replace, at most a twentieth of
-- the pool a night), then top every category's pool up to its target from the stock, the oldest first, level by level.
create or replace function public.rotate_questions()
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  c public.question_categories%rowtype;
  n_retired integer;
  n_released integer;
  out jsonb := '{}'::jsonb;
begin
  for c in select * from public.question_categories order by sort loop
    with worn as (
      select t.id from public.trial_questions t
       where t.category = c.id and t.status = 'live' and t.served >= c.retire_after
       order by t.served desc
       limit least((select count(*) from public.trial_questions s where s.category = c.id and s.status = 'stock'),
                   greatest(1, c.live_target / 20)))
    update public.trial_questions t set status = 'retired', retired_at = now() from worn where t.id = worn.id;
    get diagnostics n_retired = row_count;

    with fresh as (
      select t.id from public.trial_questions t
       where t.category = c.id and t.status = 'stock'
       order by row_number() over (partition by t.difficulty order by t.created_at, t.id), t.difficulty
       limit greatest(0, c.live_target - (select count(*) from public.trial_questions l where l.category = c.id and l.status = 'live')))
    update public.trial_questions t set status = 'live', released_at = now() from fresh where t.id = fresh.id;
    get diagnostics n_released = row_count;

    insert into public.question_rotations (category, retired, released) values (c.id, n_retired, n_released);
    out := out || jsonb_build_object(c.id, jsonb_build_object('retired', n_retired, 'released', n_released));
  end loop;
  return out;
end;
$function$;

-- The owner tools' stock table: per category, how many in play, in stock and retired; how many were worn out (retired)
-- a day over the last 14 days; and how many days the stock lasts at that pace (null: nothing worn out yet).
create or replace function public.question_stock()
 returns table (id text, name text, auto_refill boolean, live integer, stock integer, retired integer, live_target integer,
                stock_target integer, served_7d integer, worn_per_day numeric, days_left integer)
 language sql security definer set search_path to ''
as $function$
  with counts as (
    select t.category,
           count(*) filter (where t.status = 'live')::integer live,
           count(*) filter (where t.status = 'stock')::integer stock,
           count(*) filter (where t.status = 'retired')::integer retired
      from public.trial_questions t group by t.category),
  worn as (
    select r.category, sum(r.retired)::numeric / 14 per_day
      from public.question_rotations r where r.ran_at > now() - interval '14 days' group by r.category),
  seen as (
    select t.category, count(*)::integer n
      from public.questions_seen s join public.trial_questions t on t.id = s.question_id
     where s.seen_at > now() - interval '7 days' group by t.category)
  select c.id, c.name, cardinality(c.opentdb) > 0, coalesce(n.live, 0), coalesce(n.stock, 0), coalesce(n.retired, 0),
         c.live_target, c.stock_target, coalesce(s.n, 0), round(coalesce(w.per_day, 0), 1),
         case when coalesce(w.per_day, 0) > 0 then floor(coalesce(n.stock, 0) / w.per_day)::integer end
    from public.question_categories c
    left join counts n on n.category = c.id
    left join worn w on w.category = c.id
    left join seen s on s.category = c.id
   order by c.sort;
$function$;

create or replace function public.opentdb_step()
 returns text language plpgsql security definer set search_path to ''
as $function$
declare
  f public.opentdb_fetches%rowtype;
  resp record;
  body jsonb;
  item jsonb;
  v_prompt text;
  v_right text;
  v_wrongs text[];
  v_choices text[];
  v_at integer;
  n_added integer;
  pick record;
  req bigint;
begin
  -- 1. The answer to the last request, if it has come
  for f in select * from public.opentdb_fetches where done_at is null order by id loop
    select r.status_code, r.content, r.timed_out, r.error_msg into resp from net._http_response r where r.id = f.request_id;
    if not found then
      if f.sent_at < now() - interval '10 minutes' then
        update public.opentdb_fetches set done_at = now(), result = 'timeout', added = 0 where id = f.id;
      end if;
      continue;
    end if;
    if resp.status_code is distinct from 200 then
      update public.opentdb_fetches set done_at = now(), result = 'http ' || coalesce(resp.status_code::text, resp.error_msg, '?'), added = 0 where id = f.id;
      continue;
    end if;
    body := resp.content::jsonb;
    n_added := 0;
    for item in select * from jsonb_array_elements(coalesce(body -> 'results', '[]'::jsonb)) loop
      v_prompt := btrim(convert_from(decode(item ->> 'question', 'base64'), 'UTF8'));
      v_right := btrim(convert_from(decode(item ->> 'correct_answer', 'base64'), 'UTF8'));
      select array_agg(btrim(convert_from(decode(w, 'base64'), 'UTF8'))) into v_wrongs
        from jsonb_array_elements_text(item -> 'incorrect_answers') w;
      -- Short enough for a phone and the clock; nothing that dates ("currently", "this year"…); four choices
      continue when char_length(v_prompt) > 140 or char_length(v_prompt) < 10
        or v_prompt ~* '\m(current|currently|as of|this year|last year|recent|recently|latest|nowadays|today|still)\M'
        or cardinality(v_wrongs) <> 3
        or char_length(v_right) > 40 or exists (select 1 from unnest(v_wrongs) w where char_length(w) > 40);
      v_at := floor(random() * 4)::integer;
      v_choices := v_wrongs[1:v_at] || v_right || v_wrongs[v_at + 1:];
      insert into public.trial_questions (category, difficulty, prompt, choices, answer, source, status, ext_id)
      values (f.category, case when f.difficulty = 'easy' then 1 else 2 end, v_prompt, v_choices, v_at, 'opentdb', 'stock',
              'otdb:' || md5(lower(v_prompt)))
      on conflict do nothing;
      if found then
        n_added := n_added + 1;
      end if;
    end loop;
    update public.opentdb_fetches set done_at = now(), result = coalesce(body ->> 'response_code', '?'), added = n_added where id = f.id;
  end loop;
  if exists (select 1 from public.opentdb_fetches where done_at is null) then
    return 'waiting';
  end if;

  -- 2. A new request: the category with the least stock below its target, and an Open Trivia category and level
  -- that hasn't run dry (a fetch in the last 7 days that added fewer than 5, or had too few left even for 10)
  select c.id, o.cat, d.difficulty,
         coalesce((select case when x.result = '1' then 10 else 50 end from public.opentdb_fetches x
                    where x.opentdb = o.cat and x.difficulty = d.difficulty order by x.id desc limit 1), 50) amount
    into pick
    from public.question_categories c
    cross join lateral unnest(c.opentdb) o(cat)
    cross join (values ('easy'), ('medium')) d(difficulty)
   where (select count(*) from public.trial_questions t where t.category = c.id and t.status = 'stock')
         + greatest(0, c.live_target - (select count(*) from public.trial_questions t where t.category = c.id and t.status = 'live'))
         < c.stock_target
     and not exists (select 1 from public.opentdb_fetches x
                      where x.opentdb = o.cat and x.difficulty = d.difficulty and x.sent_at > now() - interval '7 days'
                        and ((x.result = '0' and x.added < 5) or (x.result = '1' and x.amount <= 10)))
   order by (select count(*) from public.trial_questions t where t.category = c.id and t.status in ('stock', 'live')), random()
   limit 1;
  if not found then
    return 'full';
  end if;
  req := net.http_get(
    'https://opentdb.com/api.php?amount=' || pick.amount || '&category=' || pick.cat || '&difficulty=' || pick.difficulty
      || '&type=multiple&encode=base64',
    timeout_milliseconds := 20000);
  insert into public.opentdb_fetches (request_id, category, opentdb, difficulty, amount)
  values (req, pick.id, pick.cat, pick.difficulty, pick.amount);
  return 'sent ' || pick.id || ' ' || pick.cat || ' ' || pick.difficulty;
end;
$function$;

revoke execute on function public.rotate_questions() from public, anon, authenticated;
revoke execute on function public.question_stock() from public, anon, authenticated;
revoke execute on function public.opentdb_step() from public, anon, authenticated;
grant execute on function public.rotate_questions() to service_role;
grant execute on function public.question_stock() to service_role;
grant execute on function public.opentdb_step() to service_role;

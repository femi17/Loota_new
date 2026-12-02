-- 2 Dec 2026: a pattern's wrong answers kept above nought too (4, 10, 5, 11 → 6 was offered −3), as the sums' are.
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

  -- From the bank, not repeating a question in this trial: the level asked first, then the ones this player hasn't
  -- seen, then the ones seen longest ago.
  select t.* into q from public.trial_questions t
    left join public.questions_seen s on s.question_id = t.id and s.user_id = uid
   where t.category = p_category and t.difficulty <= p_difficulty and not (t.id = any (p_used))
   order by (t.difficulty = p_difficulty) desc, s.seen_at nulls first, random() limit 1;
  if not found then
    return public.make_classic_question('maths', p_difficulty);
  end if;
  if uid is not null then
    insert into public.questions_seen (user_id, question_id) values (uid, q.id)
    on conflict (user_id, question_id) do update set seen_at = now();
  end if;
  return public.build_question(q.prompt, q.choices[q.answer + 1], q.choices[1:q.answer] || q.choices[q.answer + 2:])
         || jsonb_build_object('bank_id', q.id);
end;
$function$;

-- 3 Dec 2026: the Open Trivia refill (1) fills every short category (a category is short while in play + in stock is
-- below its two targets; the first version skipped empty ones), and (2) leaves out what doesn't suit Loota's players:
-- video games, comics and anime, American leagues and states, alcohol, drugs, religion. The ones already in that match
-- are retired (kept, never served).
set lock_timeout = '8s';

create or replace function public.question_unsuitable(p_text text)
 returns boolean language sql immutable set search_path to ''
as $function$
  select p_text ~* '\m(video ?games?|gaming|gamer|comics?|marvel|anime|manga|pok[eé]mon|nintendo|xbox|playstation|minecraft|fortnite|steam|ivy league|nfl|nba|mlb|nhl|super bowl|u\.?s\.? states?|american states?|alcohol|alcoholic|beers?|vodka|whiske?y|wines?|rum|cocktails?|liquor|brewery|sex|sexual|drugs?|cannabis|marijuana|cocaine|heroin|gods?|goddess|bible|jesus|allah|church|mosque|religions?|religious|nazis?|hitler|porn|playboy)\M'
$function$;

update public.trial_questions set status = 'retired', retired_at = now()
 where source = 'opentdb' and public.question_unsuitable(prompt || ' ' || array_to_string(choices, ' '));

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
        or char_length(v_right) > 40 or exists (select 1 from unnest(v_wrongs) w where char_length(w) > 40)
        or public.question_unsuitable(v_prompt || ' ' || v_right || ' ' || array_to_string(v_wrongs, ' '));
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
   where (select count(*) from public.trial_questions t where t.category = c.id and t.status in ('stock', 'live'))
         < c.live_target + c.stock_target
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

revoke execute on function public.opentdb_step() from public, anon, authenticated;
grant execute on function public.opentdb_step() to service_role;

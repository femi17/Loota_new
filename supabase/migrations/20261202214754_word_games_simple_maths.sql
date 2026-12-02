-- 2 Dec 2026 (owner): "Maths should be simple, not much people likes it", and never the same sum twice ("hope there
-- won't ever be a repetition"); and two word games: Word Chain ("start a new word with the end of the last letter …
-- form like 20 words in the same format in 60 seconds") and Word Ladder ("a four letter words, clean out a letter and
-- then replace with another letter to form another four letter words, they need to form 20").
set lock_timeout = '8s';

-- The word games are made and checked by the game's server (src/game/puzzles/wordgames.ts); here they become kinds a
-- key, a showdown and a trial can be.
alter table public.trial_attempts drop constraint trial_attempts_kind_check;
alter table public.trial_attempts add constraint trial_attempts_kind_check check (kind = any (array[
  'quiz', 'sentries', 'route', 'adire', 'tornmap', 'sudoku', 'threads', 'plots', 'patchwork', 'vowels', 'grammar',
  'algebra', 'countries', 'flags', 'brands', 'chain', 'ladder']));
alter table public.hunt_keys drop constraint hunt_keys_trial_kind_check;
alter table public.hunt_keys add constraint hunt_keys_trial_kind_check check (trial_kind = any (array[
  'quiz', 'sentries', 'route', 'adire', 'tornmap', 'sudoku', 'threads', 'plots', 'patchwork', 'vowels', 'grammar',
  'algebra', 'countries', 'flags', 'brands', 'chain', 'ladder', 'puzzle']));

create or replace function public.key_puzzle_kind(p_hunt uuid, p_key integer)
 returns text language sql immutable set search_path to ''
as $function$
  with kinds as (select array['route', 'adire', 'tornmap', 'sudoku', 'threads', 'plots', 'patchwork', 'vowels', 'grammar', 'algebra', 'countries', 'flags', 'brands', 'chain', 'ladder'] a),
       pick as (select abs(hashtext(p_hunt::text || ':' || p_key)) % 15 as i, abs(hashtext(p_hunt::text || ':' || (p_key - 1))) % 15 as j)
  select a[1 + case when p_key > 1 and i = j then (i + 1) % 15 else i end] from kinds, pick
$function$;

create or replace function public.random_puzzle_kind()
 returns text language sql set search_path to ''
as $function$
  select (array['route', 'adire', 'tornmap', 'sudoku', 'threads', 'plots', 'patchwork', 'vowels', 'grammar', 'algebra', 'countries', 'flags', 'brands', 'chain', 'ladder'])[1 + floor(random() * 15)::integer]
$function$;

-- 12, 16 or 20 words (src/game/puzzles/words.ts): 20 in 60 seconds is more typing than thumbs can do, so 90 at the last keys
create or replace function public.puzzle_seconds(p_kind text, p_level integer)
 returns integer language sql immutable set search_path to ''
as $function$
  select (case p_kind
    when 'flags' then array[30, 40, 50]
    when 'brands' then array[30, 40, 50]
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

-- A showdown offers three of the quick kinds: the word games among them now
create or replace function public.showdown_challenge(p_target uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  hunt uuid;
  me public.player_positions%rowtype;
  them public.player_positions%rowtype;
  hp public.hunt_players%rowtype;
  why text;
  have bigint;
  latest integer;
  kinds text[];
  s public.showdowns%rowtype;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  hunt := public.live_hunt_of(uid);
  if hunt is null then
    return jsonb_build_object('ok', false, 'reason', 'no_hunt');
  end if;
  if p_target = uid then
    return jsonb_build_object('ok', false, 'reason', 'self');
  end if;
  if exists (select 1 from public.showdowns where (thief = uid or target = uid) and status in ('challenged', 'running', 'fight')) then
    return jsonb_build_object('ok', false, 'reason', 'busy_me');
  end if;
  if (select count(*) from public.showdowns where thief = uid and created_at > now() - interval '1 day' and status <> 'cancelled') >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;
  if exists (select 1 from public.trial_attempts t where t.user_id = uid and t.status = 'active') or (public.jailed(uid)).id is not null or public.chased(uid) then
    return jsonb_build_object('ok', false, 'reason', 'busy_me');
  end if;
  why := public.showdown_blocked(hunt, p_target, uid);
  if why is not null then
    return jsonb_build_object('ok', false, 'reason', why);
  end if;
  select * into me from public.player_positions where user_id = uid;
  select * into them from public.player_positions where user_id = p_target;
  if me.user_id is null or public.distance_m(me.lng, me.lat, them.lng, them.lat) > 50 then
    return jsonb_build_object('ok', false, 'reason', 'far');
  end if;
  select pr.coins into have from public.profiles pr where pr.id = uid;
  if coalesce(have, 0) < public.showdown_stake() then
    return jsonb_build_object('ok', false, 'reason', 'coins', 'stake', public.showdown_stake());
  end if;
  select * into hp from public.hunt_players where hunt_id = hunt and user_id = p_target;
  select max(k.n) into latest from public.hunt_keys k where k.hunt_id = hunt and k.n <= hp.keys_held and not coalesce(k.relay, false);
  if latest is null then
    return jsonb_build_object('ok', false, 'reason', 'no_key');
  end if;
  select array_agg(x.k) into kinds from (select k from unnest(array['flags', 'brands', 'grammar', 'algebra', 'countries', 'vowels', 'chain', 'ladder']) k order by random() limit 3) x;
  perform public.apply_coin_change(uid, -public.showdown_stake(), 'spend', 'Showdown stake', null);
  insert into public.showdowns (hunt_id, thief, target, key_n, stake, offered)
  values (hunt, uid, p_target, latest, public.showdown_stake(), kinds)
  returning * into s;
  perform public.road_news(uid, 'showdown',
    '⚔️ ' || (select username from public.profiles where id = uid) || ' challenged ' || (select username from public.profiles where id = p_target) || ' to a showdown for a key!');
  return jsonb_build_object('ok', true, 'showdown', public.showdown_view(s, uid));
end;
$function$;

-- The sums and number patterns each player has had, so they don't get the same one again (the bank's questions are
-- remembered in questions_seen; these are made fresh, so they're remembered by their wording).
create table if not exists public.sums_seen (
  user_id uuid not null references auth.users (id) on delete cascade,
  prompt text not null,
  seen_at timestamptz not null default now(),
  primary key (user_id, prompt)
);
alter table public.sums_seen enable row level security;
revoke all on public.sums_seen from anon, authenticated;

-- Simple sums (add, take away, times tables, half of, 10% of) and simple patterns (count up or down by the same step,
-- doubling, steps that grow by one), tried again until it's one this player hasn't had. Levels only make the numbers a
-- little bigger; no square roots, no 27 × 24 − 130.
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
        wrong_by := greatest(1, least(wrong_by, ans::integer / 4)); -- no wrong answers below nought
      end if;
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

-- 3 Dec 2026 (owner: "There are even word problem twist like if mary is taller than john and john is taller than peter
-- who is shorter"): logic and word puzzles, made by the game like the sums (they never run out), and never the same
-- one twice for a player (remembered in sums_seen, by wording). Seven kinds, harder by level:
--   who is tallest / oldest / fastest / heaviest from clues (phrased either way: "taller than" or "shorter than");
--   at level 3 four people, "second tallest", or a "can't tell" twist; days of the week; which way you face after
--   turning; ages; change after shopping; "all of Kemi's cousins live in Kano…"; the queue puzzle.
-- They come in a "general" quiz about one question in eight, and as their own category, 'logic'.
set lock_timeout = '8s';

create or replace function public.logic_make(p_difficulty integer, out prompt text, out correct text, out wrongs text[])
 language plpgsql set search_path to ''
as $function$
declare
  names constant text[] := array['Ada', 'Bola', 'Chidi', 'Dayo', 'Efe', 'Femi', 'Ife', 'Jide', 'Kemi', 'Lola', 'Musa',
    'Ngozi', 'Obi', 'Sade', 'Tunde', 'Uche', 'Yemi', 'Mary', 'John', 'Peter', 'Amaka', 'Bayo', 'Grace', 'Kunle', 'Zara',
    'Tobi', 'Hauwa', 'Nneka', 'Segun', 'Aisha'];
  comp constant text[] := array['taller', 'older', 'faster', 'heavier'];
  rev constant text[] := array['shorter', 'younger', 'slower', 'lighter'];
  top constant text[] := array['tallest', 'oldest', 'fastest', 'heaviest'];
  bottom constant text[] := array['shortest', 'youngest', 'slowest', 'lightest'];
  days constant text[] := array['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  dirs constant text[] := array['north', 'east', 'south', 'west'];
  cities constant text[] := array['Kano', 'Lagos', 'Enugu', 'Ibadan', 'Jos', 'Calabar', 'Abuja', 'Kaduna', 'Owerri', 'Warri'];
  nm text[];
  t integer;
  facts text[];
  r double precision := random();
  kind text;
  a integer; b integer; c integer; k integer; m integer; s integer;
  turns text := '';
  item text;
  ord text;
begin
  select array_agg(x order by random()) into nm from (select x from unnest(names) x order by random() limit 4) q;
  t := 1 + floor(random() * 4)::integer;

  if p_difficulty <= 1 then
    kind := case when r < 0.4 then 'chain3' when r < 0.6 then 'days' when r < 0.8 then 'age' else 'turns' end;
  elsif p_difficulty = 2 then
    kind := case when r < 0.25 then 'chain3' when r < 0.4 then 'chain4' when r < 0.55 then 'cousins' when r < 0.7 then 'days'
                 when r < 0.85 then 'turns' else 'money' end;
  else
    kind := case when r < 0.25 then 'chain4' when r < 0.45 then 'twist' when r < 0.6 then 'queue' when r < 0.7 then 'days'
                 when r < 0.85 then 'turns' else 'age' end;
  end if;

  if kind in ('chain3', 'chain4') then
    -- nm[1] is the most (tallest…), then nm[2], nm[3] (and nm[4]); each clue phrased either way, in a shuffled order
    k := case when kind = 'chain3' then 3 else 4 end;
    select array_agg(f order by random()) into facts from (
      select case when random() < 0.5 then nm[i] || ' is ' || comp[t] || ' than ' || nm[i + 1]
                  else nm[i + 1] || ' is ' || rev[t] || ' than ' || nm[i] end f
        from generate_series(1, k - 1) i) q;
    if random() < 0.5 then
      prompt := array_to_string(facts, '. ') || '. Who is the ' || top[t] || '?';
      correct := nm[1];
    else
      prompt := array_to_string(facts, '. ') || '. Who is the ' || bottom[t] || '?';
      correct := nm[k];
    end if;
    wrongs := array(select x from unnest(nm[1:k]) x where x <> correct);
    if k = 3 then
      wrongs := wrongs || 'Can''t tell'::text;
    end if;

  elsif kind = 'twist' then
    if random() < 0.5 then
      -- one is above both others, but nothing says which of those two is lower: can't tell
      prompt := nm[1] || ' is ' || comp[t] || ' than ' || nm[2] || '. ' || nm[3] || ' is ' || rev[t] || ' than ' || nm[1]
                || '. Who is the ' || bottom[t] || '?';
      correct := 'Can''t tell';
      wrongs := nm[1:3];
    else
      -- four in a line: the second from the top
      select array_agg(f order by random()) into facts from (
        select case when random() < 0.5 then nm[i] || ' is ' || comp[t] || ' than ' || nm[i + 1]
                    else nm[i + 1] || ' is ' || rev[t] || ' than ' || nm[i] end f
          from generate_series(1, 3) i) q;
      prompt := array_to_string(facts, '. ') || '. Who is the second ' || top[t] || '?';
      correct := nm[2];
      wrongs := array[nm[1], nm[3], 'Can''t tell'];
    end if;

  elsif kind = 'cousins' then
    a := 1 + floor(random() * 10)::integer;
    item := (array['cousins', 'friends', 'classmates', 'neighbours'])[1 + floor(random() * 4)::integer];
    prompt := 'All of ' || nm[1] || '''s ' || item || ' live in ' || cities[a] || '. ' || nm[2] || ' is one of ' || nm[1]
              || '''s ' || item || '. Where does ' || nm[2] || ' live?';
    correct := cities[a];
    wrongs := array[cities[1 + a % 10], cities[1 + (a + 4) % 10], 'Can''t tell'];

  elsif kind = 'days' then
    s := floor(random() * 7)::integer; -- 0 = Monday
    if p_difficulty <= 1 then
      k := 2 + floor(random() * 4)::integer;
      prompt := 'If today is ' || days[s + 1] || ', what day will it be in ' || k || ' days?';
      a := (s + k) % 7;
    elsif p_difficulty = 2 then
      prompt := 'If yesterday was ' || days[s + 1] || ', what day is tomorrow?';
      a := (s + 2) % 7;
    else
      prompt := 'If the day after tomorrow is ' || days[s + 1] || ', what day was yesterday?';
      a := (s + 4) % 7; -- three days back
    end if;
    correct := days[a + 1];
    wrongs := array[days[(a + 1) % 7 + 1], days[(a + 6) % 7 + 1], days[(a + case when random() < 0.5 then 2 else 5 end) % 7 + 1]];

  elsif kind = 'turns' then
    s := floor(random() * 4)::integer;
    k := case when p_difficulty <= 1 then 1 when p_difficulty = 2 then 2 else 3 end;
    a := s;
    for i in 1..k loop
      if random() < 0.5 then
        a := (a + 1) % 4;
        turns := turns || case when i = 1 then 'turn ' else ', then ' end || 'right';
      else
        a := (a + 3) % 4;
        turns := turns || case when i = 1 then 'turn ' else ', then ' end || 'left';
      end if;
    end loop;
    prompt := 'You face ' || dirs[s + 1] || ' and ' || turns || '. Which way do you face now?';
    correct := initcap(dirs[a + 1]);
    wrongs := array(select initcap(x) from unnest(dirs) x where x <> dirs[a + 1]);

  elsif kind = 'age' then
    b := 5 + floor(random() * 12)::integer;
    if p_difficulty <= 1 then
      k := 2 + floor(random() * 8)::integer;
      prompt := nm[1] || ' is ' || k || ' years older than ' || nm[2] || '. ' || nm[2] || ' is ' || b || '. How old is ' || nm[1] || '?';
      a := b + k;
    else
      m := 1 + floor(random() * 4)::integer;
      prompt := nm[1] || ' is twice as old as ' || nm[2] || '. ' || nm[2] || ' is ' || b || '. How old was ' || nm[1] || ' '
                || m || ' years ago?';
      a := 2 * b - m;
    end if;
    correct := a::text;
    wrongs := public.near_numbers(a, 1);

  elsif kind = 'money' then
    c := 2 + floor(random() * 3)::integer;
    k := (array[50, 100, 120, 150, 200, 250])[1 + floor(random() * 6)::integer];
    m := ceil((c * k + 50) / 100.0)::integer * 100;
    item := (array['pens', 'mangoes', 'oranges', 'notebooks'])[1 + floor(random() * 4)::integer];
    prompt := nm[1] || ' has ₦' || m || ' and buys ' || c || ' ' || item || ' at ₦' || k || ' each. How much is left?';
    a := m - c * k;
    correct := '₦' || a;
    wrongs := array(select '₦' || x from unnest(public.near_numbers(a, 10)) x);

  else -- queue
    k := 3 + floor(random() * 7)::integer; -- from the front
    m := 2 + floor(random() * 8)::integer; -- from the back
    ord := case when m = 2 then 'nd' when m = 3 then 'rd' else 'th' end;
    prompt := 'In a queue, ' || nm[1] || ' is ' || k || case when k = 3 then 'rd' else 'th' end || ' from the front and '
              || m || ord || ' from the back. How many people are in the queue?';
    a := k + m - 1;
    correct := a::text;
    wrongs := array[(a + 1)::text, (a - 1)::text, (a + 2)::text];
  end if;
end;
$function$;

-- One for this player that they haven't had (up to 30 tries), remembered by its wording
create or replace function public.logic_question(p_difficulty integer)
 returns jsonb language plpgsql set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  q record;
begin
  for tries in 1..30 loop
    select * into q from public.logic_make(p_difficulty);
    exit when uid is null or not exists (select 1 from public.sums_seen s where s.user_id = uid and s.prompt = q.prompt);
  end loop;
  if uid is not null then
    insert into public.sums_seen (user_id, prompt) values (uid, q.prompt)
    on conflict (user_id, prompt) do update set seen_at = now();
  end if;
  return public.build_question(q.prompt, q.correct, q.wrongs);
end;
$function$;

-- In a "general" quiz about one question in eight; and 'logic' as a category of its own
create or replace function public.make_question(p_category text, p_difficulty integer, p_used bigint[] default '{}'::bigint[])
 returns jsonb language plpgsql set search_path to ''
as $function$
declare
  r double precision := random();
  d integer := least(3, greatest(1, coalesce(p_difficulty, 1)) + 1); -- one level up: the old level 1 was too easy
begin
  if p_category = 'logic' then
    return public.logic_question(d);
  elsif p_category = 'maths' then
    if r < 0.25 then
      return public.count_question(d);
    elsif r < 0.45 then
      return public.memory_number_question(d);
    end if;
  elsif p_category = 'sequences' then
    if r < 0.35 then
      return public.memory_number_question(d);
    end if;
  elsif p_category = 'general' then
    if d < 3 and r < 0.15 then
      return public.memory_question();
    elsif d < 3 and r < 0.3 then
      return public.oddone_question(false);
    elsif random() < 0.125 then
      return public.logic_question(d);
    end if;
  elsif p_category = 'nigeria' then
    if r < 0.2 then
      return public.scramble_question();
    elsif d < 3 and r < 0.35 then
      return public.oddone_question(true);
    end if;
  end if;
  return public.make_classic_question(p_category, d, p_used);
end;
$function$;

-- A key's quiz can be logic puzzles too
alter table public.hunt_keys drop constraint hunt_keys_category_check;
alter table public.hunt_keys add constraint hunt_keys_category_check check (category = any (array['maths', 'sequences', 'general', 'nigeria', 'logic']));

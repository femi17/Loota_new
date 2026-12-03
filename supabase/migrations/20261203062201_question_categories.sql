-- 3 Dec 2026 (owner: "a library of questions… store them in categories"; "add more categories, there are several"):
-- the question categories. "general" is the mix of every in_mix category; opentdb lists the Open Trivia Database
-- categories that refill a category's stock automatically (none: written in Claude Code).
set lock_timeout = '8s';

create table public.question_categories (
  id text primary key,
  name text not null,
  -- part of the "general knowledge" mix
  in_mix boolean not null default true,
  -- Open Trivia Database categories that refill its stock automatically (none: written in Claude Code)
  opentdb integer[] not null default '{}',
  -- how many in play at once, and how many kept in stock behind them
  live_target integer not null default 150 check (live_target > 0),
  stock_target integer not null default 150 check (stock_target >= 0),
  -- a question served this many times is retired at night (if the stock can replace it)
  retire_after integer not null default 150 check (retire_after > 0),
  sort integer not null default 0
);
alter table public.question_categories enable row level security;

insert into public.question_categories (id, name, in_mix, opentdb, sort) values
  ('general', 'General knowledge', true, '{9}', 1),
  ('nigeria', 'Nigeria', false, '{}', 2),
  ('road', 'Road rules', false, '{}', 3),
  ('africa', 'Africa', true, '{}', 4),
  ('world', 'Countries & capitals', true, '{22}', 5),
  ('science', 'Science & nature', true, '{17}', 6),
  ('space', 'Space', true, '{}', 7),
  ('body', 'Health & the body', true, '{}', 8),
  ('animals', 'Animals', true, '{27}', 9),
  ('history', 'History', true, '{23}', 10),
  ('sport', 'Sport', true, '{21}', 11),
  ('music', 'Music', true, '{12}', 12),
  ('film', 'Film & TV', true, '{11,14}', 13),
  ('books', 'Books & art', true, '{10,25}', 14),
  ('tech', 'Phones & tech', true, '{18,30}', 15),
  ('cars', 'Cars & transport', true, '{28}', 16),
  ('food', 'Food & drink', true, '{}', 17),
  ('money', 'Money & business', true, '{}', 18),
  ('words', 'Words & proverbs', true, '{}', 19),
  ('riddles', 'Brain teasers', true, '{}', 20);

-- What each night's swap did (for "days left")
create table public.question_rotations (
  id bigint generated always as identity primary key,
  category text not null references public.question_categories (id),
  retired integer not null,
  released integer not null,
  ran_at timestamptz not null default now()
);
alter table public.question_rotations enable row level security;

-- The Open Trivia Database refill's requests
create table public.opentdb_fetches (
  id bigint generated always as identity primary key,
  request_id bigint not null,
  category text not null references public.question_categories (id),
  opentdb integer not null,
  difficulty text not null check (difficulty in ('easy', 'medium')),
  amount integer not null,
  sent_at timestamptz not null default now(),
  done_at timestamptz,
  -- the API's response_code (0 fine, 1 too few left for that amount, 5 too fast), or 'timeout' / 'http 500'…
  result text,
  added integer
);
alter table public.opentdb_fetches enable row level security;

-- 3 Dec 2026: each bank question is in stock, in play or retired (kept, never deleted), counts how often it's been
-- served, and may come from the Open Trivia Database (ext_id) or be written in Claude Code; any category in
-- question_categories.
set lock_timeout = '8s';

alter table public.trial_questions
  add column status text not null default 'live' check (status in ('stock', 'live', 'retired')),
  add column served integer not null default 0,
  add column released_at timestamptz not null default now(),
  add column retired_at timestamptz,
  add column ext_id text;
create unique index trial_questions_prompt_key on public.trial_questions (lower(prompt));
create unique index trial_questions_ext_key on public.trial_questions (ext_id);
create index trial_questions_pick on public.trial_questions (category, status, difficulty);

alter table public.trial_questions drop constraint trial_questions_category_check;
alter table public.trial_questions add constraint trial_questions_category_fkey foreign key (category) references public.question_categories (id);
alter table public.trial_questions drop constraint trial_questions_source_check;
alter table public.trial_questions add constraint trial_questions_source_check check (source in ('hand', 'claude', 'claude-code', 'opentdb'));

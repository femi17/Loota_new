-- 3 Dec 2026: the question library's schedule. The Open Trivia refill every minute (it does nothing once every
-- category is full); the nightly swap at 2 a.m. Lagos time (01:00 UTC).
select cron.schedule('opentdb-refill', '* * * * *', 'select public.opentdb_step()');
select cron.schedule('rotate-questions', '0 1 * * *', 'select public.rotate_questions()');

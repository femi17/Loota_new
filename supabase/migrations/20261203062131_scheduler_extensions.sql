-- 3 Dec 2026: the database's own scheduler (pg_cron) and web requests (pg_net), for the question library's nightly
-- swap and its refill from the Open Trivia Database.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

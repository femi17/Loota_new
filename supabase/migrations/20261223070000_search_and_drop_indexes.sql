-- 23 Dec 2026 (owner said yes): two lookups that read whole tables.
-- Run by hand one statement at a time (CONCURRENTLY can't run inside a transaction), so the game kept running.

-- The place-name search (name ilike '%…%') read all 240k places on each search (1.5 s even when calm): 0.8 ms now.
create extension if not exists pg_trgm with schema extensions;
create index concurrently if not exists places_name_trgm on public.places using gin (name extensions.gin_trgm_ops);

-- The cruise crate lookup (cell = ? and expires_at > ?) couldn't use cruise_drops_live (that one needs taken_at is null).
create index concurrently if not exists cruise_drops_cell_expires on public.cruise_drops (cell, expires_at);

-- Also run once by hand (not repeated here): cron.job_run_details older than 7 days deleted (19k rows since 3 Dec).

-- Nightly at 03:30 UTC (owner said yes): keep only the last 7 days of scheduled-job history.
select cron.schedule('cron-history-trim', '30 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);

-- Hunt reminder emails (owner, 20 Dec 2026: "Number 4" = remind everyone with an account before a hunt opens).
-- Two reminders per hunt, to every real player (not @example.com test accounts) with a confirmed email who hasn't
-- switched them off:
--   'eve'  : from 7 pm Lagos the evening before the start day, until 2 hours before the start;
--   'soon' : from 30 minutes before the start, until 15 minutes after it.
-- /api/hunt/reminders sends what reminders_due() lists and records each send here (once per hunt, player and kind);
-- pg_cron calls it every 10 minutes.

create table if not exists public.hunt_reminders (
  hunt_id uuid not null references public.hunts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('eve', 'soon')),
  sent_at timestamptz not null default now(),
  primary key (hunt_id, user_id, kind)
);
alter table public.hunt_reminders enable row level security;
-- No policies: only the server (service role) reads or writes it.

alter table public.profiles add column if not exists email_reminders boolean not null default true;

create or replace function public.reminders_due(p_now timestamptz default now())
returns table (hunt_id uuid, title text, prize text, starts_at timestamptz, keys int, winners int, user_id uuid, email text, username text, joined boolean, kind text)
language sql
stable
security definer
set search_path to ''
as $$
  with h as (
    select x.id, x.title, x.prize, x.starts_at, x.winners,
      (select count(*)::int from public.hunt_keys k where k.hunt_id = x.id and not coalesce(k.relay, false)) as keys,
      -- 7 pm Lagos on the day before the start day (Lagos dates)
      ((((x.starts_at at time zone 'Africa/Lagos')::date - 1) + time '19:00') at time zone 'Africa/Lagos') as eve_at
    from public.hunts x
    where x.published and x.starts_at > p_now - interval '15 minutes' and x.starts_at < p_now + interval '3 days'
  ),
  due as (
    select h.*, 'eve'::text as kind from h where p_now >= h.eve_at and p_now < h.starts_at - interval '2 hours'
    union all
    select h.*, 'soon'::text from h where p_now >= h.starts_at - interval '30 minutes' and p_now < h.starts_at + interval '15 minutes'
  )
  select d.id, d.title, d.prize, d.starts_at, d.keys, d.winners, u.id, u.email::text, coalesce(p.username, 'hunter'),
    exists (select 1 from public.hunt_players hp where hp.hunt_id = d.id and hp.user_id = u.id),
    d.kind
  from due d
  cross join auth.users u
  join public.profiles p on p.id = u.id
  where u.email is not null
    and u.email_confirmed_at is not null
    and u.email not ilike '%@example.com'
    and u.deleted_at is null
    and p.email_reminders
    and not exists (select 1 from public.hunt_reminders r where r.hunt_id = d.id and r.user_id = u.id and r.kind = d.kind)
  order by d.starts_at, u.created_at;
$$;

revoke all on function public.reminders_due(timestamptz) from public, anon, authenticated;
grant execute on function public.reminders_due(timestamptz) to service_role;

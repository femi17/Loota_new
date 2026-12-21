-- No reminder emails for test hunts (owner, 21 Dec 2026: an automated test's hunt, "Clock card test (automated)", was
-- emailed to 79 players). A hunt is reminded only if it isn't test_only, was made at least an hour before it starts
-- (every automated test makes its hunt already started; a real hunt is set up well ahead), and isn't "(automated)".
-- Applied via MCP as "reminders_skip_test_hunts".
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
      ((((x.starts_at at time zone 'Africa/Lagos')::date - 1) + time '19:00') at time zone 'Africa/Lagos') as eve_at
    from public.hunts x
    where x.published
      and not coalesce(x.test_only, false)
      and x.created_at <= x.starts_at - interval '1 hour'
      and x.title not ilike '%(automated)%'
      and x.starts_at > p_now - interval '15 minutes' and x.starts_at < p_now + interval '3 days'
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

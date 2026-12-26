-- A rerun poll after a hunt (owner, 26 Dec 2026: "maybe we will setup a poll, and send emails to everyone if they want a
-- rerun… create a poll page on loota, so user can participate and choose if they want a rerun or not, and if they would
-- participate now, also, in the previous hunt in the lobby"). One poll per hunt (rerun_polls, open until closes_at), one
-- vote per hunter (rerun_votes, changeable while it's open): should we run it again, would you play, and (optional)
-- which day suits you. Anyone can see the totals; only signed-in hunters vote. Nothing here is ever deleted.
set lock_timeout = '8s';

create table if not exists public.rerun_polls (
  hunt_id uuid primary key references public.hunts (id) on delete cascade,
  opens_at timestamptz not null default now(),
  closes_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.rerun_polls enable row level security;

create table if not exists public.rerun_votes (
  hunt_id uuid not null references public.rerun_polls (hunt_id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  again boolean not null,
  play text not null check (play in ('yes', 'maybe', 'no')),
  day text check (day in ('sat', 'sun', 'weekday')),
  at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (hunt_id, user_id)
);
alter table public.rerun_votes enable row level security;

-- The poll, its totals, and the caller's own vote (null when signed out or not voted). Null if the hunt has no poll.
create or replace function public.rerun_poll(p_hunt uuid)
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  select jsonb_build_object(
    'hunt', h.id, 'title', h.title, 'prize', h.prize, 'startsAt', h.starts_at, 'endsAt', h.ends_at,
    'hunters', (select count(*) from public.hunt_players hp where hp.hunt_id = h.id),
    'closesAt', p.closes_at, 'open', now() between p.opens_at and p.closes_at, 'signedIn', auth.uid() is not null,
    'votes', (select count(*) from public.rerun_votes v where v.hunt_id = h.id),
    'again', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.again),
    'play', jsonb_build_object(
      'yes', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.play = 'yes'),
      'maybe', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.play = 'maybe'),
      'no', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.play = 'no')),
    'day', jsonb_build_object(
      'sat', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.day = 'sat'),
      'sun', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.day = 'sun'),
      'weekday', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.day = 'weekday')),
    'mine', (select jsonb_build_object('again', v.again, 'play', v.play, 'day', v.day)
               from public.rerun_votes v where v.hunt_id = h.id and v.user_id = auth.uid()))
  from public.rerun_polls p
  join public.hunts h on h.id = p.hunt_id and h.published and not coalesce(h.test_only, false)
  where p.hunt_id = p_hunt;
$function$;
revoke all on function public.rerun_poll(uuid) from public;
grant execute on function public.rerun_poll(uuid) to anon, authenticated;

-- Vote (or change your vote) while the poll is open.
create or replace function public.rerun_vote(p_hunt uuid, p_again boolean, p_play text, p_day text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'signed_out');
  end if;
  if not exists (select 1 from public.rerun_polls p join public.hunts h on h.id = p.hunt_id and h.published and not coalesce(h.test_only, false)
                  where p.hunt_id = p_hunt and now() between p.opens_at and p.closes_at) then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  if p_again is null or p_play is null or p_play not in ('yes', 'maybe', 'no') or (p_day is not null and p_day not in ('sat', 'sun', 'weekday')) then
    return jsonb_build_object('ok', false, 'reason', 'bad');
  end if;
  insert into public.rerun_votes (hunt_id, user_id, again, play, day)
  values (p_hunt, uid, p_again, p_play, p_day)
  on conflict (hunt_id, user_id) do update set again = excluded.again, play = excluded.play, day = excluded.day, updated_at = now();
  return jsonb_build_object('ok', true, 'poll', public.rerun_poll(p_hunt));
end;
$function$;
revoke all on function public.rerun_vote(uuid, boolean, text, text) from public, anon;
grant execute on function public.rerun_vote(uuid, boolean, text, text) to authenticated;

-- Open polls, for the lobby's card: each hunt's title, when it closes, and whether the caller has voted.
create or replace function public.rerun_polls_open()
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  select coalesce(jsonb_agg(jsonb_build_object('hunt', h.id, 'title', h.title, 'closesAt', p.closes_at,
           'votes', (select count(*) from public.rerun_votes v where v.hunt_id = h.id),
           'voted', exists (select 1 from public.rerun_votes v where v.hunt_id = h.id and v.user_id = auth.uid()))
         order by p.closes_at), '[]'::jsonb)
  from public.rerun_polls p
  join public.hunts h on h.id = p.hunt_id and h.published and not coalesce(h.test_only, false)
  where now() between p.opens_at and p.closes_at;
$function$;
revoke all on function public.rerun_polls_open() from public, anon;
grant execute on function public.rerun_polls_open() to authenticated;

-- The Christmas hunt, "The King's Copy": two weeks to vote (until Saturday 9 January 2027, 9 pm Lagos time)
insert into public.rerun_polls (hunt_id, closes_at)
values ('ad70e72d-3dda-4125-b3f6-73f90e3e35e6', '2027-01-09 21:00:00+01')
on conflict (hunt_id) do nothing;

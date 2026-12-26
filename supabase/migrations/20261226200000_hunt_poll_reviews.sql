-- The poll asks for ANOTHER treasure hunt, not a rerun (owner, 26 Dec 2026: "it will be a new story because most people
-- know the key location… asking if they want another treasure hunt… mention dec 28 so if we have enough vote we can run
-- it by 30th"). rerun_polls.next_at is the day we'd run it; rerun_votes.play is "do you want another hunt" and
-- rerun_votes.again now means "could you play on next_at". The function names and arguments stay as they were.
--
-- And winner reviews (owner, 26 Dec 2026: "a place for past winners to leave a review… use the reviews on the landing
-- page, and share their card"): only a hunt's prize winners can write one; an admin approves it before it shows.

alter table public.rerun_polls add column if not exists next_at timestamptz;
comment on column public.rerun_polls.next_at is 'The day the next hunt would run, which the poll asks about.';
comment on column public.rerun_votes.again is 'Could play on rerun_polls.next_at.';
comment on column public.rerun_votes.play is 'Wants another treasure hunt: yes, maybe or no.';

update public.rerun_polls
   set closes_at = '2026-12-28 21:00:00+01', next_at = '2026-12-30 10:00:00+01'
 where hunt_id = 'ad70e72d-3dda-4125-b3f6-73f90e3e35e6';

create or replace function public.rerun_poll(p_hunt uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'hunt', h.id, 'title', h.title, 'prize', h.prize, 'startsAt', h.starts_at, 'endsAt', h.ends_at,
    'hunters', (select count(*) from public.hunt_players hp where hp.hunt_id = h.id),
    'closesAt', p.closes_at, 'nextAt', p.next_at, 'open', now() between p.opens_at and p.closes_at, 'signedIn', auth.uid() is not null,
    'votes', (select count(*) from public.rerun_votes v where v.hunt_id = h.id),
    'onDate', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.again),
    'play', jsonb_build_object(
      'yes', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.play = 'yes'),
      'maybe', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.play = 'maybe'),
      'no', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.play = 'no')),
    'day', jsonb_build_object(
      'sat', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.day = 'sat'),
      'sun', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.day = 'sun'),
      'weekday', (select count(*) from public.rerun_votes v where v.hunt_id = h.id and v.day = 'weekday')),
    'mine', (select jsonb_build_object('onDate', v.again, 'play', v.play, 'day', v.day)
               from public.rerun_votes v where v.hunt_id = h.id and v.user_id = auth.uid()))
  from public.rerun_polls p
  join public.hunts h on h.id = p.hunt_id and h.published and not coalesce(h.test_only, false)
  where p.hunt_id = p_hunt;
$$;

create or replace function public.rerun_polls_open()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('hunt', h.id, 'title', h.title, 'closesAt', p.closes_at, 'nextAt', p.next_at,
           'votes', (select count(*) from public.rerun_votes v where v.hunt_id = h.id),
           'voted', exists (select 1 from public.rerun_votes v where v.hunt_id = h.id and v.user_id = auth.uid()))
         order by p.closes_at), '[]'::jsonb)
  from public.rerun_polls p
  join public.hunts h on h.id = p.hunt_id and h.published and not coalesce(h.test_only, false)
  where now() between p.opens_at and p.closes_at;
$$;

-- Winner reviews
create table if not exists public.winner_reviews (
  hunt_id uuid not null references public.hunts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 10 and 500),
  rating smallint not null check (rating between 1 and 5),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (hunt_id, user_id)
);
alter table public.winner_reviews enable row level security;

/** The hunts the caller won a prize in, with their review if they wrote one. */
create or replace function public.my_review_slots()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'hunt', h.id, 'title', h.title, 'prize', h.prize, 'place', pc.place,
           'review', (select jsonb_build_object('body', r.body, 'rating', r.rating, 'status', r.status)
                        from public.winner_reviews r where r.hunt_id = h.id and r.user_id = pc.user_id))
         order by h.ends_at desc), '[]'::jsonb)
  from public.prize_claims pc
  join public.hunts h on h.id = pc.hunt_id and h.published and not coalesce(h.test_only, false)
  where pc.user_id = auth.uid() and pc.winner;
$$;

/** A winner writes (or rewrites) their review; any change waits for an admin again. */
create or replace function public.save_winner_review(p_hunt uuid, p_body text, p_rating int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  b text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'signed_out');
  end if;
  if not exists (select 1 from public.prize_claims pc join public.hunts h on h.id = pc.hunt_id and h.published and not coalesce(h.test_only, false)
                  where pc.hunt_id = p_hunt and pc.user_id = uid and pc.winner) then
    return jsonb_build_object('ok', false, 'reason', 'not_winner');
  end if;
  if char_length(b) < 10 or char_length(b) > 500 then
    return jsonb_build_object('ok', false, 'reason', 'length');
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    return jsonb_build_object('ok', false, 'reason', 'rating');
  end if;
  insert into public.winner_reviews (hunt_id, user_id, body, rating)
  values (p_hunt, uid, b, p_rating)
  on conflict (hunt_id, user_id) do update set body = excluded.body, rating = excluded.rating, status = 'waiting', updated_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

/**
 * The winners of the latest real hunts that had any (up to 3 hunts), with their approved reviews: for the landing page
 * and the lobby. Only what's public already: hunter names, places and the hunt.
 */
create or replace function public.winners_showcase()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x.j order by x.ends_at desc), '[]'::jsonb)
  from (
    select h.ends_at, jsonb_build_object(
             'hunt', h.id, 'title', h.title, 'prize', h.prize, 'endsAt', h.ends_at,
             'hunters', (select count(*) from public.hunt_players hp where hp.hunt_id = h.id),
             'winners', (select jsonb_agg(jsonb_build_object(
                                 'place', pc.place, 'name', p.username,
                                 'review', (select jsonb_build_object('body', r.body, 'rating', r.rating)
                                              from public.winner_reviews r
                                             where r.hunt_id = pc.hunt_id and r.user_id = pc.user_id and r.status = 'approved'))
                               order by pc.place)
                           from public.prize_claims pc join public.profiles p on p.id = pc.user_id
                          where pc.hunt_id = h.id and pc.winner and p.username is not null)) j
    from public.hunts h
    where h.published and not coalesce(h.test_only, false) and h.ends_at < now()
      and exists (select 1 from public.prize_claims pc where pc.hunt_id = h.id and pc.winner)
    order by h.ends_at desc
    limit 3
  ) x;
$$;

revoke all on function public.my_review_slots() from public, anon;
revoke all on function public.save_winner_review(uuid, text, int) from public, anon;
revoke all on function public.winners_showcase() from public;
grant execute on function public.my_review_slots() to authenticated;
grant execute on function public.save_winner_review(uuid, text, int) to authenticated;
grant execute on function public.winners_showcase() to anon, authenticated;

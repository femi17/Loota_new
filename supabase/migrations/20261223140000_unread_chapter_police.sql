-- Reading the chapter before reaching its place (owner, 23 Dec 2026: "I didn't open chapter 2 and 3, but I went to the
-- location directly and I was not penalized… if they land of the key location without spending time to read through,
-- police should pick them up for cheating, no bail 30mins").
--   * chapter_reads: how long each hunter has had each chapter open on their screen (their game tells it every few
--     seconds while the page is up; each tell counts at most 6 s, and never more than the time since the last one).
--   * house_here: the first time a hunter steps into a key's place, if they've had its chapter open for less than it
--     takes to read (reading_seconds: 5 words a second + 15 s, never under 30 s), the police take them: reason 'cheat',
--     30 minutes, no bail (pay_bail already refuses a cheat arrest), and a cheat_flags row for the owner.
set lock_timeout = '8s';

create table if not exists public.chapter_reads (
  user_id uuid not null references auth.users (id) on delete cascade,
  hunt_id uuid not null references public.hunts (id) on delete cascade,
  n integer not null,
  seconds numeric not null default 0,
  last_at timestamptz not null default now(),
  primary key (user_id, hunt_id, n)
);
alter table public.chapter_reads enable row level security; -- only through chapter_reading()

create or replace function public.chapter_reading(p_hunt uuid, p_n integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  held integer;
begin
  if uid is null or p_n is null or p_n < 1 then
    return;
  end if;
  select keys_held into held from public.hunt_players where hunt_id = p_hunt and user_id = uid;
  if held is null or p_n > held + 1 then
    return; -- not in the hunt, or a chapter not open to them yet
  end if;
  insert into public.chapter_reads as r (user_id, hunt_id, n, seconds, last_at)
  values (uid, p_hunt, p_n, 0, now())
  on conflict (user_id, hunt_id, n) do update
    set seconds = r.seconds + least(greatest(extract(epoch from now() - r.last_at), 0), 6), last_at = now();
end;
$$;
revoke execute on function public.chapter_reading(uuid, integer) from public, anon;
grant execute on function public.chapter_reading(uuid, integer) to authenticated;

alter table public.cheat_flags drop constraint if exists cheat_flags_kind_check;
alter table public.cheat_flags add constraint cheat_flags_kind_check check (kind in ('fast_answer', 'unread_chapter'));

create or replace function public.house_here(p_hunt uuid, uid uuid)
returns table (k public.hunt_keys, hp public.hunt_players, reason text)
language plpgsql security definer set search_path = '' as $$
declare
  h public.hunts%rowtype;
  here record;
  chapter text;
  needed integer;
  readfor numeric;
  parked text;
  rented text;
begin
  select * into h from public.hunts where id = p_hunt and published;
  if h.id is null or public.hunt_phase(h) <> 'live' then
    reason := 'not_live'; return next; return;
  end if;
  select * into hp from public.hunt_players p where p.hunt_id = p_hunt and p.user_id = uid for update;
  if hp.user_id is null or hp.finished_at is not null then
    reason := 'not_hunting'; return next; return;
  end if;
  select * into k from public.hunt_keys hk where hk.hunt_id = p_hunt and hk.n = hp.keys_held + 1;
  if k.n is null or k.house is null then
    reason := 'no_house'; return next; return;
  end if;
  select lng, lat into here from public.player_positions where user_id = uid;
  if here.lng is null or (public.distance_m(here.lng, here.lat, k.area_lng, k.area_lat) > greatest(coalesce(k.exact_m, 120), 120)
      and public.distance_m(here.lng, here.lat, k.spot_lng, k.spot_lat) > greatest(coalesce(k.exact_m, 120), 120)) then
    reason := 'away'; return next; return;
  end if;
  if hp.house_key is distinct from k.n then
    update public.hunt_players p set house_key = k.n, house_room = null, house_dug = null, house_items = '{}', house_out_until = null
     where p.hunt_id = p_hunt and p.user_id = uid returning * into hp;
    -- First steps into this key's place: did they read its chapter? (owner, 23 Dec 2026)
    if h.story is not null then
      chapter := coalesce(h.story -> 'chapters' -> (k.n::text) ->> 'text', '');
      if k.n = 1 then
        chapter := coalesce(h.story -> 'chapters' -> '0' ->> 'text', '') || ' ' || chapter;
      end if;
      needed := public.reading_seconds(chapter);
      select r.seconds into readfor from public.chapter_reads r where r.user_id = uid and r.hunt_id = p_hunt and r.n = k.n;
      if coalesce(readfor, 0) < needed then
        insert into public.cheat_flags (hunt_id, user_id, key_n, kind, seconds, needed, detail)
        values (p_hunt, uid, k.n, 'unread_chapter', round(coalesce(readfor, 0), 1), needed, jsonb_build_object('arrived', 'key place'));
        if (public.jailed(uid)).id is null then
          update public.player_vehicles
             set in_use = false, stranded_at = now(), lng = here.lng, lat = here.lat
           where user_id = uid and in_use and impounded_at is null
          returning kind into parked;
          select kind into rented from public.vehicle_rentals where user_id = uid and ended_at is null;
          if rented is not null then
            perform public.settle_rental(uid);
          end if;
          insert into public.idle_arrests (user_id, lng, lat, still_minutes, until, bail, rental_ended, reason, stars, parked_kind, remaining_s)
          values (uid, here.lng, here.lat, 0, 'infinity', 0, rented is not null, 'cheat', null, parked, 1800);
          update public.player_positions set mode = 'walk', resting_since = null where user_id = uid;
        end if;
        reason := 'arrested'; return next; return;
      end if;
    end if;
  end if;
  return next;
end;
$$;
revoke execute on function public.house_here(uuid, uuid) from public, anon, authenticated;

-- Test hunts (owner, 21 Dec 2026: "create an invisible test hunt… Not visible to the user or maybe only visible to an
-- admin, so I too can test it, also, if you create a test account it should not be included in the x max hunt
-- counter"). A hunt marked test_only plays as any published hunt, but only the team sees it: staff (admins) and the
-- team's own accounts (profiles.prize_eligible = false). It's never on the home page, its "hunters joined" counter or
-- its live map, never in the hunt reminder emails, and nobody else can join it, even with its link.

alter table public.hunts add column if not exists test_only boolean not null default false;
comment on column public.hunts.test_only is 'A test hunt: seen and joined only by staff and the team''s own accounts (public.is_staff).';

-- The team: admins and the accounts that can't win prizes (the owner's own, family, test)
create or replace function public.is_staff(p_user uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $$
  select coalesce((select coalesce(p.is_admin, false) or not coalesce(p.prize_eligible, true) from public.profiles p where p.id = p_user), false)
$$;
revoke all on function public.is_staff(uuid) from public, anon, authenticated;

-- The lobby's hunts: a test hunt only for the team, and marked
create or replace function public.list_hunts()
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', h.id, 'title', h.title, 'prize', h.prize, 'description', h.description,
      'winners', h.winners, 'startsAt', h.starts_at, 'endsAt', h.ends_at,
      'phase', public.hunt_phase(h),
      'allDay', h.all_day,
      'streamUrl', h.stream_url,
      'test', h.test_only,
      'keys', public.real_keys(h.id),
      'players', (select count(*) from public.hunt_players p where p.hunt_id = h.id),
      'joined', exists (select 1 from public.hunt_players p where p.hunt_id = h.id and p.user_id = auth.uid()))
    order by h.starts_at), '[]'::jsonb)
  from public.hunts h
  where h.published and h.ends_at > now() - interval '7 days'
    and (not h.test_only or public.is_staff(auth.uid()));
$function$;

-- Joining: a test hunt only for the team
create or replace function public.join_hunt(p_hunt uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  h public.hunts%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  select * into h from public.hunts where id = p_hunt and published;
  if not found or (h.test_only and not public.is_staff(auth.uid())) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if public.hunt_phase(h) = 'ended' then
    return jsonb_build_object('ok', false, 'reason', 'ended');
  end if;
  insert into public.hunt_players (hunt_id, user_id) values (p_hunt, auth.uid()) on conflict do nothing;
  return jsonb_build_object('ok', true);
end;
$function$;

-- The home page's live map: never a test hunt
create or replace function public.public_hunt_field()
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  with h as (
    select id, title, prize, winners, starts_at, ends_at, keys from (
      select hu.id, hu.title, hu.prize, hu.winners, hu.starts_at, hu.ends_at,
             (select count(*) from public.hunt_keys k where k.hunt_id = hu.id) as keys
        from public.hunts hu
       where hu.published and not hu.test_only and hu.ends_at > now()
       order by hu.starts_at
       limit 1) x
  ), p as (
    select hp.user_id, pr.username, pr.avatar, hp.keys_held, hp.place, hp.last_key_at, hp.joined_at, hp.finished_at,
           round(pp.lng::numeric, 4)::float8 as lng, round(pp.lat::numeric, 4)::float8 as lat,
           public.wonder_cloaked(hp.user_id, h.id) as hidden
      from h
      join public.hunt_players hp on hp.hunt_id = h.id
      join public.profiles pr on pr.id = hp.user_id
      left join public.player_positions pp on pp.user_id = hp.user_id
  )
  select case when not exists (select 1 from h) then null else jsonb_build_object(
    'title', (select title from h),
    'prize', (select prize from h),
    'winners', (select winners from h),
    'startsAt', (select starts_at from h),
    'endsAt', (select ends_at from h),
    'keys', (select keys from h),
    'count', (select count(*) from p),
    'hunters', coalesce((
      select jsonb_agg(jsonb_build_object('name', username, 'look', avatar, 'keys', keys_held, 'lng', lng, 'lat', lat)
                       order by keys_held desc, public.board_mix(user_id))
        from (select * from p where not hidden and lng is not null order by keys_held desc, public.board_mix(user_id) limit 300) q), '[]'::jsonb),
    'board', coalesce((
      select jsonb_agg(jsonb_build_object('name', username, 'keys', keys_held, 'place', place) order by rk)
        from (select username, keys_held, place,
                     row_number() over (order by place nulls last, keys_held desc, last_key_at nulls last, public.board_mix(user_id)) as rk
                from p) b where rk <= 5), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('at', at, 'kind', kind, 'text', text) order by at desc)
        from (
          select * from (
            select p.joined_at as at, 'joined' as kind, p.username || ' joined the hunt' as text from p
            union all
            select t.ended_at, 'key', pr.username || ' earned Key ' || t.key_n || '!'
              from public.trial_attempts t join public.profiles pr on pr.id = t.user_id
             where t.hunt_id = (select id from h) and t.status = 'passed'
            union all
            select p.finished_at, 'finished', p.username || ' finished ' ||
                   case p.place when 1 then '1st' when 2 then '2nd' when 3 then '3rd' else p.place || 'th' end ||
                   case when p.place <= (select winners from h) then ' and WINS!' else '' end
              from p where p.finished_at is not null
          ) all_ev where at is not null order by at desc limit 6) ev), '[]'::jsonb)
  ) end;
$function$;

-- The reminder emails: never for a test hunt
create or replace function public.reminders_due(p_now timestamp with time zone default now())
 returns table(hunt_id uuid, title text, prize text, starts_at timestamp with time zone, keys integer, winners integer, user_id uuid, email text, username text, joined boolean, kind text)
 language sql
 stable security definer
 set search_path to ''
as $function$
  with h as (
    select x.id, x.title, x.prize, x.starts_at, x.winners,
      (select count(*)::int from public.hunt_keys k where k.hunt_id = x.id and not coalesce(k.relay, false)) as keys,
      ((((x.starts_at at time zone 'Africa/Lagos')::date - 1) + time '19:00') at time zone 'Africa/Lagos') as eve_at
    from public.hunts x
    where x.published and not x.test_only and x.starts_at > p_now - interval '15 minutes' and x.starts_at < p_now + interval '3 days'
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
$function$;

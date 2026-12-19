set lock_timeout = '8s';
-- The home page's live map shows what the broadcast shows (owner, 19 Dec 2026: "like pope just joined 2hrs ago, the
-- leader board, the countdown to the start date. The name of the hunt the prize, keys, and hunters"): adds the prize,
-- winners, the top 5 and the latest news (joined, keys earned, finished). Still names only, no ids.
create or replace function public.public_hunt_field()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  with h as (
    select id, title, prize, winners, starts_at, ends_at, keys from (
      select hu.id, hu.title, hu.prize, hu.winners, hu.starts_at, hu.ends_at,
             (select count(*) from public.hunt_keys k where k.hunt_id = hu.id) as keys
        from public.hunts hu
       where hu.published and hu.ends_at > now()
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
                       order by keys_held desc, joined_at)
        from (select * from p where not hidden and lng is not null order by keys_held desc, joined_at limit 300) q), '[]'::jsonb),
    'board', coalesce((
      select jsonb_agg(jsonb_build_object('name', username, 'keys', keys_held, 'place', place) order by rk)
        from (select username, keys_held, place,
                     row_number() over (order by place nulls last, keys_held desc, last_key_at nulls last, joined_at) as rk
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
$$;
revoke all on function public.public_hunt_field() from public;
grant execute on function public.public_hunt_field() to anon, authenticated;

set lock_timeout = '8s';
-- The home page's live map (owner, 19 Dec 2026: "show them on the map. Do not make the map static"): the next (or live)
-- published hunt and where its hunters stand, for anyone (no sign-in). Only a name, a look, keys held and the spot on the
-- game map (rounded to ~10 m; a home is a public spot, never an address); no ids; anyone cloaked by a Wonder is left off.
create or replace function public.public_hunt_field()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  with h as (
    select id, title, starts_at, ends_at, keys from (
      select hu.id, hu.title, hu.starts_at, hu.ends_at, (select count(*) from public.hunt_keys k where k.hunt_id = hu.id) as keys
        from public.hunts hu
       where hu.published and hu.ends_at > now()
       order by hu.starts_at
       limit 1) x
  ), p as (
    select pr.username, pr.avatar, hp.keys_held, hp.joined_at,
           round(pp.lng::numeric, 4)::float8 as lng, round(pp.lat::numeric, 4)::float8 as lat,
           public.wonder_cloaked(hp.user_id, h.id) as hidden
      from h
      join public.hunt_players hp on hp.hunt_id = h.id
      join public.profiles pr on pr.id = hp.user_id
      left join public.player_positions pp on pp.user_id = hp.user_id
  )
  select case when not exists (select 1 from h) then null else jsonb_build_object(
    'title', (select title from h),
    'startsAt', (select starts_at from h),
    'endsAt', (select ends_at from h),
    'keys', (select keys from h),
    'count', (select count(*) from p),
    'hunters', coalesce((
      select jsonb_agg(jsonb_build_object('name', username, 'look', avatar, 'keys', keys_held, 'lng', lng, 'lat', lat)
                       order by keys_held desc, joined_at)
        from (select * from p where not hidden and lng is not null order by keys_held desc, joined_at limit 300) q), '[]'::jsonb)
  ) end;
$$;
revoke all on function public.public_hunt_field() from public;
grant execute on function public.public_hunt_field() to anon, authenticated;

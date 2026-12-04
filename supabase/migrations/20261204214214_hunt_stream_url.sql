-- The hunt's live show (owner, 4 Dec 2026: "how do we promote the live streaming on Youtube, so even if people are not
-- playing they can watch live"): the link the owner pastes in Owner tools, shown to everyone as "Watch live".
alter table public.hunts add column if not exists stream_url text
  check (stream_url is null or stream_url ~ '^https://([a-z0-9-]+\.)?(youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com)/[^\s<>"]{1,300}$');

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
      'keys', public.real_keys(h.id),
      'players', (select count(*) from public.hunt_players p where p.hunt_id = h.id),
      'joined', exists (select 1 from public.hunt_players p where p.hunt_id = h.id and p.user_id = auth.uid()))
    order by h.starts_at), '[]'::jsonb)
  from public.hunts h
  where h.published and h.ends_at > now() - interval '7 days';
$function$;

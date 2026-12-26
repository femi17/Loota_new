-- The lobby chat moves into a drawer behind a 💬 icon (owner, 26 Dec 2026: "should use an icon, and open as a drawer
-- like the icons in the play page"). The icon shows how many messages came in since you last looked; this counts them
-- (others' messages and replies newer than the last one you saw, from the past 7 days, up to 99) without reading the
-- whole feed. The lobby asks when it opens, when you come back to the tab and once a minute while the tab is open.
set lock_timeout = '8s';

create or replace function public.lobby_chat_new_count(p_after bigint default 0)
 returns integer
 language sql
 stable security definer
 set search_path to ''
as $function$
  select case when auth.uid() is null then 0 else (
    select count(*)::integer from (
      select 1 from public.lobby_chat c
       where c.id > coalesce(p_after, 0) and c.user_id <> auth.uid() and not c.hidden and not c.removed
         and c.at > now() - interval '7 days'
       order by c.id desc limit 99) n) end
$function$;
revoke all on function public.lobby_chat_new_count(bigint) from public, anon;
grant execute on function public.lobby_chat_new_count(bigint) to authenticated;

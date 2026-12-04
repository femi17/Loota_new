-- 4 Dec 2026 (owner: "If we have 1000 users, they will probably look like themselves… even if we have 1m players, they
-- can never look alike"): every saved look has a fingerprint (look_key: skin, hair, hair colour unless bald, top, top
-- colour, trousers, extra), and no two hunters may share one. look_taken() lets the look editor say, while choosing,
-- whether a look is already someone else's. Bald looks ignore the hair colour (it doesn't show).
set lock_timeout = '8s';

alter table public.profiles add column look_key text;

update public.profiles
   set look_key = lower(concat_ws('|', avatar->>'skin', avatar->>'hair',
                         case when avatar->>'hair' = 'bald' then '-' else avatar->>'hairColour' end,
                         avatar->>'top', avatar->>'topColour', avatar->>'bottomsColour', avatar->>'extra'))
 where avatar ? 'hair';

create unique index profiles_look_key on public.profiles (look_key);

create or replace function public.look_taken(p_key text)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists (select 1 from public.profiles where look_key = lower(p_key) and id is distinct from auth.uid());
$function$;
revoke execute on function public.look_taken(text) from public, anon;
grant execute on function public.look_taken(text) to authenticated, service_role;

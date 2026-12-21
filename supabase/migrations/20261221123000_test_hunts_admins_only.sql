-- Test hunts for admins only (owner, 21 Dec 2026: "I said no test hunt should be visible to users. I signed in with an
-- account that is not admin, and I can see the test hunt. What if users go and join that one thinking that is the xmas
-- hunt"). Only an admin (profiles.is_admin) sees a test hunt in the lobby or can join it; the team's other accounts,
-- which can't win prizes, no longer do.
create or replace function public.is_staff(p_user uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $$
  select coalesce((select coalesce(p.is_admin, false) from public.profiles p where p.id = p_user), false)
$$;
revoke all on function public.is_staff(uuid) from public, anon, authenticated;
comment on column public.hunts.test_only is 'A test hunt: seen and joined only by admins (public.is_staff).';

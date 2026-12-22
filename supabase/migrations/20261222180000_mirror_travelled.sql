-- How far each Mirror copy has travelled (owner, 22 Dec 2026: "can the km travel by a copy shown under the copy icon"):
-- a running total of the metres it went (over all the trips it was sent on), counted where its way is paid for
-- (mirror_settle). A fresh Mirror starts at 0, and so does the body left behind as a copy by Become.

alter table public.mirror_copies add column if not exists travelled_m double precision not null default 0;

do $$
declare
  f text;
  d text;
  swaps text[][] := array[
    -- what it went, counted with what it spent
    array['public.mirror_settle(uuid)',
          $q$energy_used = energy_used + moved * public.energy_per_m(c.mode)$q$,
          $q$energy_used = energy_used + moved * public.energy_per_m(c.mode), travelled_m = travelled_m + moved$q$],
    -- a fresh Mirror: from 0
    array['public.use_wonder(uuid,double precision,double precision)',
          $q$energy_used = 0, coins_used = 0, note = null;$q$,
          $q$energy_used = 0, coins_used = 0, note = null, travelled_m = 0;$q$],
    -- the body left behind by Become: from 0
    array['public.mirror_swap(uuid,integer,double precision,double precision,boolean)',
          $q$gone_m = 0, leg_end_m = 0, state = 'go'$q$,
          $q$gone_m = 0, leg_end_m = 0, travelled_m = 0, state = 'go'$q$],
    -- the phone is told
    array['public.mirror_state()',
          $q$'coinsUsed', c.coins_used)$q$,
          $q$'coinsUsed', c.coins_used, 'travelledM', round(c.travelled_m::numeric))$q$]
  ];
  i integer;
begin
  for i in 1 .. array_length(swaps, 1) loop
    f := swaps[i][1];
    d := pg_get_functiondef(f::regprocedure);
    if position(swaps[i][2] in d) = 0 then
      raise exception '%: text to change not found', f;
    end if;
    if position(swaps[i][3] in d) > 0 then
      continue; -- (already changed)
    end if;
    execute replace(d, swaps[i][2], swaps[i][3]);
  end loop;
end $$;

-- (create or replace keeps grants; mirror_settle and mirror_swap stay closed to players)
revoke execute on function public.mirror_settle(uuid) from public, anon, authenticated;
revoke execute on function public.mirror_swap(uuid, integer, double precision, double precision, boolean) from public, anon, authenticated;

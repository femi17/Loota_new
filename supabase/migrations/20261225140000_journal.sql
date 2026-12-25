-- The Journal (owner, 25 Dec 2026: "we should be able to buy a journal, where each address can be stored… users won't
-- have to keep typing the address again when going back to the place, they can easily just map it out"): bought once
-- for 50 coins and kept. The places themselves stay on the player's own phone (never sent to the server, so no one else
-- and no broadcast can see them); the server only knows that the Journal was bought.
alter table public.profiles add column if not exists journal boolean not null default false;

create or replace function public.journal_price()
 returns integer
 language sql
 immutable
 set search_path to ''
as $function$ select 50 $function$;

create or replace function public.buy_journal()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  me public.profiles%rowtype;
  balance bigint;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select * into me from public.profiles where id = uid for update;
  if me.journal then
    return jsonb_build_object('ok', false, 'reason', 'owned');
  end if;
  if me.coins < public.journal_price() then
    return jsonb_build_object('ok', false, 'reason', 'coins', 'price', public.journal_price());
  end if;
  balance := public.apply_coin_change(uid, -public.journal_price(), 'spend', 'A journal', 'journal:' || uid);
  update public.profiles set journal = true where id = uid;
  return jsonb_build_object('ok', true, 'balance', balance);
end;
$function$;

revoke all on function public.buy_journal() from public, anon;
grant execute on function public.buy_journal() to authenticated;

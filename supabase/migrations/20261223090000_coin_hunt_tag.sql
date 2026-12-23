-- What players spend in a hunt (owner, 23 Dec 2026: "track the fees spent by each users of the xmas hunt when it
-- start. We capture… the charge… minus the initial 500 we gave them… how much we can expect each user to spend… also
-- help determine the number of keys the hunt will have").
--
-- Every coin change already goes through apply_coin_change into coin_transactions. Now each one also records the hunt
-- the player was in at that moment: a published hunt they joined that is running now (a real hunt before a test hunt,
-- if both). Free roam and the days between hunts stay unmarked (null). The Owner tools page "Spending" reads it.

alter table public.coin_transactions
  add column hunt_id uuid references public.hunts (id) on delete set null;

create index coin_transactions_hunt_idx on public.coin_transactions (hunt_id, user_id) where hunt_id is not null;

create or replace function public.apply_coin_change(
  p_user uuid,
  p_amount bigint,
  p_kind text,
  p_reason text,
  p_reference text default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_balance bigint;
  v_hunt uuid;
begin
  if p_reference is not null then
    select balance_after into new_balance
      from public.coin_transactions where reference = p_reference;
    if found then
      return new_balance; -- already applied
    end if;
  end if;

  -- The coins >= 0 check rejects spending more than the player has.
  update public.profiles set coins = coins + p_amount
   where id = p_user
   returning coins into new_balance;
  if not found then
    raise exception 'No such player';
  end if;

  -- The hunt they're in right now (hunts that run now are few; then one primary-key look-up per hunt)
  select h.id into v_hunt
    from public.hunts h
    join public.hunt_players hp on hp.hunt_id = h.id and hp.user_id = p_user
   where h.published and h.starts_at <= now() and h.ends_at > now()
   order by h.test_only, h.starts_at desc
   limit 1;

  insert into public.coin_transactions (user_id, amount, balance_after, kind, reason, reference, hunt_id)
  values (p_user, p_amount, new_balance, p_kind, p_reason, p_reference, v_hunt);

  return new_balance;
end;
$$;

-- Each player's coins in one hunt: spent (charges, as a positive number), earned in play, bought, refunded; and
-- whether they count (staff and test accounts don't, in a real hunt). Owner tools only (the secret key).
create or replace function public.hunt_spend(p_hunt uuid)
returns table (
  user_id uuid,
  username text,
  counts boolean,
  keys_held int,
  finished boolean,
  spent bigint,
  earned bigint,
  bought bigint,
  refunded bigint,
  charges int
)
language sql
stable
security definer
set search_path = ''
as $$
  select hp.user_id,
         p.username,
         (h.test_only or public.prize_eligible(hp.user_id)) as counts,
         hp.keys_held,
         hp.finished_at is not null as finished,
         coalesce(-sum(t.amount) filter (where t.kind = 'spend'), 0)::bigint as spent,
         coalesce(sum(t.amount) filter (where t.kind = 'earn'), 0)::bigint as earned,
         coalesce(sum(t.amount) filter (where t.kind = 'purchase'), 0)::bigint as bought,
         coalesce(sum(t.amount) filter (where t.kind = 'refund'), 0)::bigint as refunded,
         (count(t.id) filter (where t.kind = 'spend'))::int as charges
    from public.hunt_players hp
    join public.hunts h on h.id = hp.hunt_id
    join public.profiles p on p.id = hp.user_id
    left join public.coin_transactions t on t.hunt_id = hp.hunt_id and t.user_id = hp.user_id
   where hp.hunt_id = p_hunt
   group by hp.user_id, p.username, h.test_only, hp.keys_held, hp.finished_at;
$$;

-- What the coins went on in one hunt, by charge (numbers taken out, so "Rented a bicycle for 5 min" and "for 8 min"
-- are one line), counting players who count only.
create or replace function public.hunt_spend_reasons(p_hunt uuid)
returns table (reason text, charges int, players int, spent bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select regexp_replace(regexp_replace(regexp_replace(t.reason, '\(?[0-9][0-9,.]*\s*(km|min|m)?( away)?\)?', '…', 'g'), '\s+', ' ', 'g'), '…( …)+', '…', 'g') as reason,
         count(*)::int,
         count(distinct t.user_id)::int,
         (-sum(t.amount))::bigint
    from public.coin_transactions t
    join public.hunts h on h.id = t.hunt_id
   where t.hunt_id = p_hunt and t.kind = 'spend' and (h.test_only or public.prize_eligible(t.user_id))
   group by 1
   order by 4 desc;
$$;

revoke execute on function public.hunt_spend(uuid) from public, anon, authenticated;
revoke execute on function public.hunt_spend_reasons(uuid) from public, anon, authenticated;
grant execute on function public.hunt_spend(uuid) to service_role;
grant execute on function public.hunt_spend_reasons(uuid) to service_role;

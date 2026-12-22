-- A lost key can be won again at its place (owner, 22 Dec 2026: "olu steals my key… when I got there, the first chest
-- said it is open, I should go to the other house light up, no house was light up"; asked how to get it back: "Win it
-- again at the place"). The key's chain of three locks (the chest, room 1, then the two lit houses, rooms 6 and 7) stayed
-- opened for the hunter who had won it, so the chain pointed nowhere. Now, whenever a hunter's keys go down (a showdown
-- steal, the Thief's Hand, the Orb of Oblivion, the Cataclysm Orb, anything), the chain of each key they no longer hold
-- is shut again, its last try timed out: back at the place, each lock has a new puzzle (house_room_try gives a fresh
-- try). The other boxes (coins, a chapter, traps) stay as they were; bonuses can't be paid twice (hunt_bonuses).

create or replace function public.reset_lost_key_chains()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.keys_held < old.keys_held then
    update public.house_room_puzzles
       set solved_at = null, outcome = null, thrown_at = now(), started_at = now() - interval '1 day', misses = 0
     where user_id = new.user_id and hunt_id = new.hunt_id and key_n > new.keys_held and room in (1, 6, 7)
       and solved_at is not null;
  end if;
  return new;
end;
$$;

create trigger hunt_players_reset_lost_key_chains
  after update of keys_held on public.hunt_players
  for each row execute function public.reset_lost_key_chains();

-- Keys already lost before this: their chains shut now too (only rows for keys above what the hunter holds)
update public.house_room_puzzles p
   set solved_at = null, outcome = null, thrown_at = now(), started_at = now() - interval '1 day', misses = 0
  from public.hunt_players hp
 where hp.user_id = p.user_id and hp.hunt_id = p.hunt_id and p.key_n > hp.keys_held and p.room in (1, 6, 7)
   and p.solved_at is not null and hp.finished_at is null;

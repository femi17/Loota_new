-- Only real, eligible players take a finishing place (owner, 20 Dec 2026: "make sure the prize logic is working and
-- cannot be gamed. Only winners should be eligible"; the rules: "People who run Loota, and their close families, can
-- play but can't win prizes"). Staff (admins), close family (profiles.prize_eligible = false, set by us) and test
-- accounts (@example.com) can still collect every key, but they finish without a place, so the real finishers are
-- numbered 1, 2, 3… with no gaps and every "winner" check (place <= winners: the hunt card, recap, board, broadcast,
-- the prize email, the admin's Prizes page) only ever counts real players.

alter table public.profiles add column if not exists prize_eligible boolean not null default true;
-- (Players can't change it: their only column grants on profiles are avatar and username.)

create or replace function public.prize_eligible(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(p.prize_eligible, true) and not coalesce(p.is_admin, false)
     and coalesce((select u.email not ilike '%@example.com' from auth.users u where u.id = p_user), false)
  from public.profiles p where p.id = p_user;
$$;
revoke all on function public.prize_eligible(uuid) from public, anon, authenticated;

create or replace function public.award_trial(t trial_attempts, h hunts)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  k public.hunt_keys%rowtype;
  stops int;
  held int;
  finished_place int;
  eligible boolean;
  next_riddle text;
  bonuses jsonb;
begin
  select * into k from public.hunt_keys where hunt_id = t.hunt_id and n = t.key_n;
  update public.trial_attempts set status = 'passed', ended_at = now() where id = t.id returning * into t;
  select count(*) into stops from public.hunt_keys where hunt_id = t.hunt_id;
  update public.hunt_players
     set keys_held = keys_held + 1, last_key_at = now(), approach_key = null
   where hunt_id = t.hunt_id and user_id = t.user_id
   returning keys_held into held;

  if k.relay then
    select riddle into next_riddle from public.hunt_keys where hunt_id = t.hunt_id and n = held + 1;
    return jsonb_build_object('ok', true, 'result', 'relay', 'key', public.stop_key(t.hunt_id, t.key_n),
      'keysHeld', public.keys_in(t.hunt_id, held), 'keys', public.real_keys(t.hunt_id), 'riddle', next_riddle);
  end if;

  bonuses := public.key_bonuses(t, h);
  if held >= stops then
    -- Lock the hunt's finishers so two players can't take the same place.
    perform 1 from public.hunts where id = t.hunt_id for update;
    eligible := coalesce(public.prize_eligible(t.user_id), false);
    if eligible then
      select count(*) + 1 into finished_place from public.hunt_players where hunt_id = t.hunt_id and finished_at is not null and place is not null;
    end if;
    update public.hunt_players set finished_at = now(), place = finished_place where hunt_id = t.hunt_id and user_id = t.user_id;
    return jsonb_build_object('ok', true, 'result', 'finished', 'keysHeld', public.keys_in(t.hunt_id, held), 'keys', public.real_keys(t.hunt_id),
      'place', finished_place, 'winner', eligible and finished_place <= h.winners, 'eligible', eligible, 'bonuses', bonuses);
  end if;

  select riddle into next_riddle from public.hunt_keys where hunt_id = t.hunt_id and n = held + 1;
  return jsonb_build_object('ok', true, 'result', 'key', 'keysHeld', public.keys_in(t.hunt_id, held), 'keys', public.real_keys(t.hunt_id),
    'riddle', next_riddle, 'bonuses', bonuses);
end;
$$;

-- Server-only tables: no player permissions at all (row security already refused them; this is a second lock).
revoke all on table public.prize_claims from anon, authenticated;
revoke all on table public.house_room_puzzles from anon, authenticated;
revoke all on table public.hunt_reminders from anon, authenticated;

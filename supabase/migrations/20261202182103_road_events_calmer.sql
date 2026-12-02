set lock_timeout = '8s';

-- Owner, 2 Dec 2026: roadside people and police turn up far too often, the checkpoint questions are easy and repeat.
-- 1. A road-rules bank (category 'road') in trial_questions, asked through make_classic_question, so a player sees every
--    one before any comes back (questions_seen).
alter table public.trial_questions drop constraint trial_questions_category_check;
alter table public.trial_questions add constraint trial_questions_category_check
  check (category = any (array['general', 'nigeria', 'road']));

insert into public.trial_questions (category, difficulty, prompt, choices, answer, source) values
('road', 1, 'What does FRSC stand for?', array['Federal Road Safety Corps', 'Federal Roads and Streets Commission', 'Federal Road Security Council', 'Free Road Safety Committee'], 0, 'hand'),
('road', 1, 'A triangle-shaped road sign with a red border usually…', array['Warns of danger ahead', 'Gives an order you must obey', 'Shows directions', 'Marks a car park'], 0, 'hand'),
('road', 1, 'A round road sign with a red border usually…', array['Tells you what you must not do', 'Warns of a bend', 'Points to a tourist site', 'Shows a hospital'], 0, 'hand'),
('road', 1, 'What must you do at a STOP sign?', array['Stop completely, then go when it’s safe', 'Slow down and keep going', 'Hoot and carry on', 'Stop only if police are there'], 0, 'hand'),
('road', 1, 'Before you pull away from the kerb, you should…', array['Check your mirrors and blind spot', 'Hoot twice', 'Flash your headlights', 'Rev the engine'], 0, 'hand'),
('road', 1, 'A broken white line in the middle of the road means…', array['You may cross it to overtake when it’s safe', 'You must never cross it', 'The road is closed ahead', 'Parking is allowed'], 0, 'hand'),
('road', 1, 'Children in a car are safest…', array['In the back seat, belted in or in a child seat', 'On the front passenger’s lap', 'Standing between the seats', 'In the boot'], 0, 'hand'),
('road', 1, 'When should you use your indicator?', array['Before you turn or change lanes', 'Only on highways', 'After you have turned', 'Only at night'], 0, 'hand'),
('road', 1, 'Crossing a road on foot in Nigeria, which way should you look first?', array['Left', 'Right', 'Behind you', 'It doesn’t matter'], 0, 'hand'),
('road', 1, 'What is the safest place to cross a busy road on foot?', array['A zebra crossing or a footbridge', 'Between parked cars', 'On a bend', 'Where traffic is fastest'], 0, 'hand'),
('road', 1, 'A green arrow traffic light means…', array['You may go the way the arrow points', 'Stop', 'Only buses may go', 'Get ready to stop'], 0, 'hand'),
('road', 1, 'Where should you never park?', array['On a bend, at a junction or at a bus stop', 'In a marked parking bay', 'In a car park', 'In your own compound'], 0, 'hand'),
('road', 1, 'A white “P” on a blue sign means…', array['Parking', 'Police', 'Petrol', 'Pedestrians'], 0, 'hand'),
('road', 1, 'Why are speed limits low near schools?', array['Children can run into the road suddenly', 'To save fuel', 'To cut noise', 'To protect the road surface'], 0, 'hand'),
('road', 1, 'How does a seat belt protect you in a crash?', array['It stops you being thrown forward or out', 'It makes the car stop faster', 'It locks the doors', 'It switches on the airbag'], 0, 'hand'),
('road', 2, 'A solid white line in the middle of the road means…', array['Do not cross it or overtake over it', 'An overtaking lane', 'A bus lane', 'Road works ahead'], 0, 'hand'),
('road', 2, 'At a roundabout, who usually has the right of way?', array['Traffic already on the roundabout', 'Traffic joining it', 'The bigger vehicle', 'Whoever hoots first'], 0, 'hand'),
('road', 2, 'In Nigeria, you drive round a roundabout…', array['Anticlockwise', 'Clockwise', 'Either way', 'Straight across the middle'], 0, 'hand'),
('road', 2, 'What is the “two-second rule” for?', array['Keeping a safe gap behind the vehicle in front', 'Waiting at a green light', 'How long to hoot', 'Checking your mirrors'], 0, 'hand'),
('road', 2, 'On a wet road, the distance you need to stop is…', array['Longer', 'Shorter', 'The same', 'Halved'], 0, 'hand'),
('road', 2, 'A tyre bursts while you drive fast. What should you do?', array['Hold the wheel firmly and slow down gently', 'Brake as hard as you can', 'Swerve to the kerb', 'Switch off the engine'], 0, 'hand'),
('road', 2, 'When should you switch on your hazard lights?', array['When you’ve broken down and are a danger to others', 'When you want to park anywhere', 'Whenever it rains', 'When you’re in a hurry'], 0, 'hand'),
('road', 2, 'Why should you not overtake on a bend or near the top of a hill?', array['You can’t see what’s coming the other way', 'It wastes fuel', 'It’s slower', 'The road gets narrower'], 0, 'hand'),
('road', 2, 'You feel very tired while driving. What should you do?', array['Stop somewhere safe and rest', 'Drive faster to arrive sooner', 'Open the window and keep going', 'Turn the music up'], 0, 'hand'),
('road', 2, 'An oncoming car’s headlights dazzle you at night. You should…', array['Slow down and look to the edge of your lane', 'Flash your full beam back', 'Close your eyes for a moment', 'Speed up to get past'], 0, 'hand'),
('road', 2, 'Coming out of a side street onto a main road, you must…', array['Give way to traffic on the main road', 'Expect the traffic to stop for you', 'Hoot and go', 'Flash your lights and pull out'], 0, 'hand'),
('road', 2, 'What does BRT stand for in Lagos?', array['Bus Rapid Transit', 'Big Road Taxi', 'Bus Route Terminal', 'Busy Road Traffic'], 0, 'hand'),
('road', 2, 'A “No Entry” sign means…', array['Vehicles must not enter that road from this side', 'Only buses may enter', 'Enter slowly', 'Parking ahead'], 0, 'hand'),
('road', 2, 'Which tyres make skidding most likely?', array['Worn, bald tyres', 'New tyres', 'Tyres at the right pressure', 'Clean tyres'], 0, 'hand'),
('road', 2, 'A vehicle’s “blind spot” is…', array['An area your mirrors don’t show', 'A dark street', 'The middle of a roundabout', 'A broken street light'], 0, 'hand'),
('road', 2, 'The light turns amber just as you reach the junction. You should…', array['Stop, unless you’re too close to stop safely', 'Speed up to beat the red', 'Hoot and carry on', 'Reverse'], 0, 'hand'),
('road', 2, 'You are first at the scene of a crash. What do you do first?', array['Make the scene safe and call for help', 'Move the injured straight away', 'Take photos to post online', 'Drive off quickly'], 0, 'hand'),
('road', 2, 'Which is a sign a tyre is low on air?', array['It looks flat at the bottom and the steering feels heavy', 'It squeaks when new', 'The car goes faster', 'The fuel gauge drops'], 0, 'hand'),
('road', 3, 'Which agency manages traffic on Lagos roads?', array['LASTMA', 'NAFDAC', 'NIPOST', 'NIMC'], 0, 'hand'),
('road', 3, 'What does LASTMA stand for?', array['Lagos State Traffic Management Authority', 'Lagos State Transport Ministry Agency', 'Lagos Street and Traffic Monitoring Association', 'Lagos State Taxi Management Authority'], 0, 'hand'),
('road', 3, 'In Nigeria, what does VIO stand for?', array['Vehicle Inspection Officer', 'Vehicle Insurance Office', 'Visiting Inspector of Officers', 'Vehicle Identification Order'], 0, 'hand'),
('road', 3, 'If you double your speed, your braking distance becomes about…', array['Four times as long', 'Twice as long', 'The same', 'Half as long'], 0, 'hand'),
('road', 3, 'Which of these make your stopping distance longer?', array['Speed, wet roads and worn tyres all do', 'Only speed', 'Only worn tyres', 'None of them'], 0, 'hand'),
('road', 3, 'Aquaplaning happens when…', array['A layer of water lifts the tyres off the road', 'The brakes overheat', 'The engine floods', 'A tyre bursts'], 0, 'hand'),
('road', 3, '“Engine braking” means…', array['Using a lower gear to help slow down', 'Switching the engine off to stop', 'Pressing brake and accelerator together', 'Braking with the handbrake'], 0, 'hand'),
('road', 3, 'Why can brakes stop working well on a long downhill?', array['They get too hot from constant use', 'The road is too steep', 'The tyres are cold', 'The fuel runs low'], 0, 'hand'),
('road', 3, 'What does ABS stop from happening when you brake hard?', array['The wheels locking, so you can still steer', 'The engine stalling', 'The lights failing', 'The horn sounding'], 0, 'hand'),
('road', 3, 'What is Nigeria’s national emergency phone number?', array['112', '999', '911', '101'], 0, 'hand'),
('road', 3, 'Why should you never use a phone while driving?', array['It takes your eyes and mind off the road', 'It drains the battery', 'It’s too noisy', 'It overheats the phone'], 0, 'hand');

-- 2. The checkpoint asks from that bank, at levels 2–3; nothing else calls road_safety_question.
create or replace function public.road_safety_question()
 returns jsonb
 language sql
 set search_path to ''
as $function$
  select public.make_classic_question('road', 2 + floor(random() * 2)::integer) - 'bank_id';
$function$;

-- 3. Fewer stops: at least 12 minutes between them (was 4) and a 1-in-4 chance each roll (was 1-in-3), so about one
--    every quarter of an hour on the move; police at most once in 30 minutes, and less often on a motorbike or car (35%,
--    was 60%). A passer-by's riddle is level 2–3 (was 1).
create or replace function public.road_event_roll(p_hunt uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  h public.hunts%rowtype;
  hp public.hunt_players%rowtype;
  pos public.player_positions%rowtype;
  e public.road_events%rowtype;
  what text;
  in_hunt boolean;
  police_lately boolean;
  missing text[];
  officers text[] := array['Officer Bello', 'Inspector Okafor', 'Sergeant Ade', 'Officer Musa'];
  travellers text[] := array['Mr Femi', 'Blessing', 'Uncle Joe', 'Aisha', 'Emeka'];
  sellers text[] := array['Mama Titi', 'Iya Basira', 'Aunty Grace', 'Mama Nkechi'];
  -- Who plays which game by the road: an old chess player, a cups hustler, children with their cards.
  chess_players text[] := array['Baba Sola', 'Uncle Ikenna', 'Mallam Sani', 'Pa Adewale'];
  cup_men text[] := array['Tunde Wayo', 'Sharp Kola', 'Emeka Cups', 'Bobo Lagos'];
  card_kids text[] := array['Little Bisi', 'Chidi and Ada', 'Tobi', 'Zainab'];
  g jsonb;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if p_hunt is not null then
    select * into h from public.hunts where id = p_hunt and published;
    select * into hp from public.hunt_players where hunt_id = p_hunt and user_id = uid;
  end if;
  in_hunt := h.id is not null and public.hunt_phase(h) = 'live' and hp.user_id is not null and hp.finished_at is null;
  -- One still waiting for an answer (a reload): the same one.
  select * into e from public.road_events where user_id = uid and resolved_at is null and created_at > now() - interval '3 minutes' order by id desc limit 1;
  if e.id is not null then
    return jsonb_build_object('ok', true, 'event', public.road_event_json(e));
  end if;
  if exists (select 1 from public.road_events where user_id = uid and created_at > now() - interval '12 minutes') or random() >= 0.25 then
    return jsonb_build_object('ok', true, 'event', null);
  end if;
  if (in_hunt and exists (select 1 from public.trial_attempts where hunt_id = p_hunt and user_id = uid and status = 'active'))
     or exists (select 1 from public.transit_trips where user_id = uid and ended_at is null) then
    return jsonb_build_object('ok', true, 'event', null);
  end if;
  select * into pos from public.player_positions where user_id = uid;
  missing := public.missing_papers(uid, pos.mode, pos.lng, pos.lat);
  police_lately := exists (select 1 from public.road_events where user_id = uid and kind = 'checkpoint' and created_at > now() - interval '30 minutes');
  if pos.mode in ('motorbike', 'car') then
    what := case when not police_lately and random() < 0.35 then 'checkpoint' else 'traveller' end;
  elsif pos.mode = 'bicycle' and cardinality(missing) > 0 then
    what := case when not police_lately and random() < 0.5 then 'checkpoint' else 'seller' end; -- riding without a light at night
  else
    what := case when random() < 0.5 then 'seller' else 'traveller' end;
  end if;
  -- A passer-by mostly brings a game (a riddle now and then); a traveller has one to offer once you've helped.
  g := case when what = 'traveller' or (what = 'seller' and random() < 0.7) then public.road_game() end;
  insert into public.road_events (user_id, hunt_id, kind, npc, question, missing, game)
  values (uid, case when in_hunt then p_hunt end, what,
          case when what = 'checkpoint' then officers[1 + floor(random() * array_length(officers, 1))::integer]
               when what = 'seller' and g ->> 'type' = 'chess' then chess_players[1 + floor(random() * 4)::integer]
               when what = 'seller' and g ->> 'type' = 'cups' then cup_men[1 + floor(random() * 4)::integer]
               when what = 'seller' and g ->> 'type' = 'pairs' then card_kids[1 + floor(random() * 4)::integer]
               when what = 'seller' then sellers[1 + floor(random() * array_length(sellers, 1))::integer]
               else travellers[1 + floor(random() * array_length(travellers, 1))::integer] end,
          case when what = 'checkpoint' then public.road_safety_question()
               when what = 'seller' and g is null then public.make_classic_question(case when random() < 0.5 then 'nigeria' else 'general' end, 2 + floor(random() * 2)::integer) - 'bank_id' end,
          case when what = 'checkpoint' then missing else '{}' end,
          g)
  returning * into e;
  return jsonb_build_object('ok', true, 'event', public.road_event_json(e));
end;
$function$;

-- The main-road note never queues behind the player's own save (owner, 21 Dec 2026: the server froze in busy moments and
-- the logs showed note_main_road waiting up to 10 s on the player's player_positions row). It gives up after 1 s; the
-- game tells it again 2 s later (GameMap lawTick), so the idle law never acts on a stale flag.

alter function public.note_main_road(boolean) set lock_timeout = '1s';

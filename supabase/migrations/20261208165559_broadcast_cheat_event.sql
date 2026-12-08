-- The broadcast's events: a hunter locked up for answering faster than the story can be read (reason 'cheat') was shown
-- as "arrested for idling on a main road". Now its own kind ('cheat', for the narrator) and its own words. The rest of
-- broadcast_state is unchanged: patched in place.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.broadcast_state(uuid)'::regprocedure);
  d := replace(d, $a$select j.at, 'jail', pr.username$a$,
                  $a$select j.at, case when j.reason = 'cheat' then 'cheat' else 'jail' end, pr.username$a$);
  d := replace(d, $a$case when j.reason = 'chase'$a$,
                  $a$case when j.reason = 'cheat'
                     then '🚔 ' || pr.username || ' was locked up: answered too fast to be fair (no bail)'
                     when j.reason = 'chase'$a$);
  if strpos(d, 'too fast to be fair') = 0 or strpos(d, $a$then 'cheat' else 'jail'$a$) = 0 then
    raise exception 'broadcast_state not patched';
  end if;
  execute d;
end $$;

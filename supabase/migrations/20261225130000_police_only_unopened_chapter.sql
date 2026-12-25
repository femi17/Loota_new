-- The reading police only take a hunter who never opened the key's chapter (owner, 25 Dec 2026: "The too fast to be
-- true should be for not opening the chapter at all, I opened and read all the text, yet says I was too fast").
--   * house_here: reaching a key's place is an arrest only when that chapter was never opened (no chapter_reads row),
--     not when it was open for less than reading_seconds.
--   * lock_guess: naming the right place fast is an arrest only when the chapter was never opened, too.
-- Only those two conditions change; the rest of each function stays as it is.
do $do$
declare
  d text;
  a text;
begin
  d := pg_get_functiondef('public.house_here(uuid, uuid)'::regprocedure);
  a := 'if coalesce(readfor, 0) < needed then';
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then
    raise exception 'house_here: expected exactly one reading check';
  end if;
  execute replace(d, a, 'if readfor is null then');

  d := pg_get_functiondef('public.lock_guess(uuid, double precision, double precision, text)'::regprocedure);
  a := 'if took < needed then';
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then
    raise exception 'lock_guess: expected exactly one fast-answer check';
  end if;
  execute replace(d, a, 'if took < needed and not exists (select 1 from public.chapter_reads r where r.user_id = uid and r.hunt_id = p_hunt and r.n = k.n) then');
end;
$do$;

-- The broadcast's line for such an arrest says what it now means.
do $do$
declare
  d text := pg_get_functiondef('public.broadcast_state(uuid, uuid)'::regprocedure);
  a text := 'answered too fast to be fair';
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then
    raise exception 'broadcast_state: expected exactly one arrest line';
  end if;
  execute replace(d, a, 'skipped the chapter');
end;
$do$;

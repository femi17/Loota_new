-- 4 Dec 2026: the look's fingerprint is worked out by the database whenever a look is saved (players can only change
-- their avatar, never look_key), so a look someone else already wears is refused (unique profiles_look_key).
set lock_timeout = '8s';

create or replace function public.profiles_look_key()
 returns trigger language plpgsql set search_path to ''
as $function$
begin
  new.look_key := case when new.avatar ? 'hair' then
    lower(concat_ws('|', new.avatar->>'skin', new.avatar->>'hair',
                    case when new.avatar->>'hair' = 'bald' then '-' else new.avatar->>'hairColour' end,
                    new.avatar->>'top', new.avatar->>'topColour', new.avatar->>'bottomsColour', new.avatar->>'extra'))
  end;
  return new;
end;
$function$;

create trigger profiles_look_key before insert or update of avatar on public.profiles
  for each row execute function public.profiles_look_key();

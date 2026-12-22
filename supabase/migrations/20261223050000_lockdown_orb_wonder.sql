-- The Lockdown Orb is a Wonder (owner, 22 Dec 2026: "Orb should not be put under relics, orb should be put under
-- wonders"): a supply drop's Orb goes to player_wonders (fades at the hunt's end, like the others), use_wonder raises
-- its dome, and the dome lasts 30 minutes (like the Sandstorm Crown and the Mirror of Many; was an hour as a relic).
-- Nobody held an Orb relic when this ran. use_relic's Orb branch stays for safety but no Orb relic is given any more.
do $$
declare
  def text;
  pat text;
begin
  def := pg_get_functiondef('public.drop_solved'::regproc);
  pat := $p$d.wonder in ('lockdown_orb', 'rain_charm', 'tracker')$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'drop_solved: relic list not found once';
  end if;
  execute replace(def, pat, $p$d.wonder in ('rain_charm', 'tracker')$p$);

  def := pg_get_functiondef('public.use_wonder'::regproc);
  pat := $p$    elsif wd.wonder = 'sandstorm_crown' then$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'use_wonder: sandstorm branch not found once';
  end if;
  execute replace(def, pat, $r$    elsif wd.wonder = 'lockdown_orb' then
      -- A Wonder since 22 Dec 2026 (was a relic): a dome over the holder's key area for 30 minutes
      extra := public.raise_dome(uid);
      if not (extra ->> 'ok')::boolean then
        return extra; -- not used up (no hunt key, the final key, a dome already up)
      end if;
      lasts := (extra ->> 'until')::timestamptz;
      extra := extra - 'ok';
      msg := me || ' raised the Lockdown Orb: a dome over Key ' || (extra ->> 'key') || '''s area for 30 minutes!';
$r$ || pat);

  def := pg_get_functiondef('public.raise_dome'::regproc);
  pat := $p$now() + interval '1 hour'$p$;
  if (length(def) - length(replace(def, pat, ''))) / length(pat) <> 1 then
    raise exception 'raise_dome: dome time not found once';
  end if;
  execute replace(def, pat, $p$now() + interval '30 minutes'$p$);
end $$;

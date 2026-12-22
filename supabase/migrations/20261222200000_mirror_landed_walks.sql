-- A copy that lands walks on from the moment it landed (not from the next time anyone asks): its walk's first stretch is
-- planned there and then, as far as its share of the energy above 20 takes it (as section 2 of mirror_settle does).
do $patch$
declare
  def text := pg_get_functiondef('public.mirror_settle(uuid)'::regprocedure);
  was text := E'        perform public.mirror_next_leg(p_uid, c.n, t_end);\n        select * into c from public.mirror_copies where user_id = p_uid and n = c.n;\n';
  now_ text := was || E'        if c.state = ''go'' and c.mode <> ''plane'' and c.path_m > 0 and c.leg_end_m < c.gone_m + 0.5 then\n'
    || E'          -- (landed: walks on from then, as far as its share of the energy above 20 takes it)\n'
    || E'          select count(*) into k from public.mirror_copies\n'
    || E'           where user_id = p_uid and ended_at is null and shattered_at is null and state in (''go'', ''stuck'') and mode <> ''plane'' and gone_m < path_m - 0.5;\n'
    || E'          update public.mirror_copies set leg_end_m = least(path_m, gone_m + greatest(0, e - e_used - 20) / greatest(k, 1) / public.mirror_epm(mode))\n'
    || E'           where user_id = p_uid and n = c.n;\n'
    || E'          select * into c from public.mirror_copies where user_id = p_uid and n = c.n;\n'
    || E'        end if;\n';
begin
  if position('(landed: walks on from then' in def) > 0 then
    return;
  end if;
  if position(was in def) = 0 then
    raise exception 'mirror_settle: next-leg step not found';
  end if;
  execute replace(def, was, now_);
end;
$patch$;
revoke execute on function public.mirror_settle(uuid) from public, anon, authenticated;

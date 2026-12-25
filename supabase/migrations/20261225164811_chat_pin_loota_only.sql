-- Only Loota's own posts and polls can be pinned (owner, 25 Dec 2026: "I still pin on a user non admin chat, remove
-- that"). Admins only, as before; a hunter's message or any reply is refused with 'not_loota'. Unpinning always works.
set lock_timeout = '8s';
create or replace function public.chat_pin(p_id bigint, p_pin boolean default true)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  c public.hunt_chat%rowtype;
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Admins only';
  end if;
  select * into c from public.hunt_chat where id = p_id;
  if c.id is null then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;
  if coalesce(p_pin, true) and (not c.official or c.reply_to is not null) then
    return jsonb_build_object('ok', false, 'reason', 'not_loota');
  end if;
  update public.hunt_chat set pinned_at = null where hunt_id = c.hunt_id and pinned_at is not null;
  if coalesce(p_pin, true) then
    update public.hunt_chat set pinned_at = now(), hidden = false where id = p_id;
  end if;
  return jsonb_build_object('ok', true);
end;
$function$;

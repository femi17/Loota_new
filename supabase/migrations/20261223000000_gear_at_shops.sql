-- Gear and papers are got in person (owner, 22 Dec 2026: "when a user buys a vehicle, they buy it along with all other
-- things, like jack, license etc, but this should not be. We sell the vehicle alone… then need to get to a location on
-- the map, to get it. Like go to the license office to register their car, and get driver's license, go to store to
-- buy helmet or flashlight… Getting these should not be automatic").
--
-- Two new kinds of place: 'office' (a licensing office: licences, registration, insurance) and 'store' (a shop: the
-- bicycle light, the helmet, the jack and spare; a mechanic sells the jack too). They come from the map's own tiles the
-- first time a player needs one around (GET /api/world/shops, kept in places, place_lookups remembers the square).
-- buy_addon now sells only at the right place: the player's saved position within 80 m of one.

alter table public.places drop constraint if exists places_kind_check;
alter table public.places add constraint places_kind_check
  check (kind = any (array['fuel', 'hospital', 'eat', 'rest', 'tyres', 'mechanic', 'police', 'office', 'store']));

create table if not exists public.place_lookups (
  cell text not null,
  kind text not null,
  looked_at timestamptz not null default now(),
  found integer not null default 0,
  primary key (cell, kind)
);
alter table public.place_lookups enable row level security; -- (the server's own: no policies)

/** Where each piece of gear or papers is got. */
create or replace function public.addon_place(p_addon text)
returns text[]
language sql
immutable
set search_path to ''
as $$
  select case
    when p_addon in ('rider_licence', 'driver_licence', 'registration', 'insurance') then array['office']
    when p_addon = 'jack' then array['store', 'mechanic']
    else array['store'] end;
$$;

create or replace function public.buy_addon(p_addon text, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  v public.player_vehicles%rowtype;
  have boolean;
  price integer;
  balance bigint;
  label text;
  here public.places%rowtype;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if not ((p_addon = 'light' and p_kind = 'bicycle') or (p_addon = 'helmet' and p_kind = 'motorbike')
          or (p_addon = 'registration' and p_kind in ('motorbike', 'car')) or (p_addon = 'insurance' and p_kind = 'car')
          or (p_addon = 'rider_licence' and p_kind = 'motorbike') or (p_addon = 'driver_licence' and p_kind = 'car')
          or (p_addon = 'jack' and p_kind in ('motorbike', 'car'))) then
    return jsonb_build_object('ok', false, 'reason', 'unknown');
  end if;
  if p_addon in ('rider_licence', 'driver_licence') then
    select case p_addon when 'rider_licence' then rider_licence else driver_licence end into have from public.profiles where id = uid;
  else
    select * into v from public.player_vehicles where user_id = uid and kind = p_kind for update;
    if v.id is null then
      return jsonb_build_object('ok', false, 'reason', 'no_vehicle');
    end if;
    have := case p_addon when 'light' then v.light when 'helmet' then v.helmet when 'registration' then v.registered
                         when 'jack' then v.jack else v.insured end;
  end if;
  if have then
    return jsonb_build_object('ok', false, 'reason', 'have');
  end if;
  -- In person, at a licensing office or a shop (never from anywhere)
  here := public.place_at(public.addon_place(p_addon), uid, 80);
  if here.id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_here', 'need', (public.addon_place(p_addon))[1]);
  end if;
  price := public.addon_price(p_addon, p_kind);
  label := case p_addon
    when 'light' then 'A bicycle light'
    when 'helmet' then 'A helmet'
    when 'rider_licence' then 'A rider''s licence'
    when 'driver_licence' then 'A driver''s licence'
    when 'registration' then 'Registration for your ' || p_kind
    when 'jack' then 'A jack and spare tyre for your ' || p_kind
    else 'Insurance for your car' end;
  begin
    balance := public.apply_coin_change(uid, -price, 'spend', label || ' (' || here.name || ')', null);
  exception when check_violation then
    return jsonb_build_object('ok', false, 'reason', 'coins', 'price', price);
  end;
  if p_addon = 'rider_licence' then
    update public.profiles set rider_licence = true where id = uid;
  elsif p_addon = 'driver_licence' then
    update public.profiles set driver_licence = true where id = uid;
  else
    update public.player_vehicles set
      light = light or p_addon = 'light',
      helmet = helmet or p_addon = 'helmet',
      registered = registered or p_addon = 'registration',
      insured = insured or p_addon = 'insurance',
      jack = jack or p_addon = 'jack'
     where id = v.id;
  end if;
  return jsonb_build_object('ok', true, 'price', price, 'balance', balance, 'place', here.name);
end;
$function$;

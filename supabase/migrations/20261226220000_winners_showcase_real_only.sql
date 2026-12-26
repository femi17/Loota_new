-- Only real winners in the public list (after a test winner with a made-up place showed for a minute on 26 Dec 2026):
-- a prize place within the hunt's winners, never a staff or test account (prize_eligible false) or an admin. Reviews
-- likewise only from a real prize place.
create or replace function public.winners_showcase()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x.j order by x.ends_at desc), '[]'::jsonb)
  from (
    select h.ends_at, jsonb_build_object(
             'hunt', h.id, 'title', h.title, 'prize', h.prize, 'endsAt', h.ends_at,
             'hunters', (select count(*) from public.hunt_players hp where hp.hunt_id = h.id),
             'winners', (select jsonb_agg(jsonb_build_object(
                                 'place', pc.place, 'name', p.username,
                                 'review', (select jsonb_build_object('body', r.body, 'rating', r.rating)
                                              from public.winner_reviews r
                                             where r.hunt_id = pc.hunt_id and r.user_id = pc.user_id and r.status = 'approved'))
                               order by pc.place)
                           from public.prize_claims pc join public.profiles p on p.id = pc.user_id
                          where pc.hunt_id = h.id and pc.winner and pc.place <= h.winners
                            and p.username is not null and coalesce(p.prize_eligible, true) and not coalesce(p.is_admin, false))) j
    from public.hunts h
    where h.published and not coalesce(h.test_only, false) and h.ends_at < now()
      and exists (select 1 from public.prize_claims pc join public.profiles p on p.id = pc.user_id
                   where pc.hunt_id = h.id and pc.winner and pc.place <= h.winners and coalesce(p.prize_eligible, true) and not coalesce(p.is_admin, false))
    order by h.ends_at desc
    limit 3
  ) x;
$$;

create or replace function public.my_review_slots()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'hunt', h.id, 'title', h.title, 'prize', h.prize, 'place', pc.place,
           'review', (select jsonb_build_object('body', r.body, 'rating', r.rating, 'status', r.status)
                        from public.winner_reviews r where r.hunt_id = h.id and r.user_id = pc.user_id))
         order by h.ends_at desc), '[]'::jsonb)
  from public.prize_claims pc
  join public.hunts h on h.id = pc.hunt_id and h.published and not coalesce(h.test_only, false)
  where pc.user_id = auth.uid() and pc.winner and pc.place <= h.winners;
$$;

create or replace function public.save_winner_review(p_hunt uuid, p_body text, p_rating int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  b text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'signed_out');
  end if;
  if not exists (select 1 from public.prize_claims pc join public.hunts h on h.id = pc.hunt_id and h.published and not coalesce(h.test_only, false)
                  where pc.hunt_id = p_hunt and pc.user_id = uid and pc.winner and pc.place <= h.winners) then
    return jsonb_build_object('ok', false, 'reason', 'not_winner');
  end if;
  if char_length(b) < 10 or char_length(b) > 500 then
    return jsonb_build_object('ok', false, 'reason', 'length');
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    return jsonb_build_object('ok', false, 'reason', 'rating');
  end if;
  insert into public.winner_reviews (hunt_id, user_id, body, rating)
  values (p_hunt, uid, b, p_rating)
  on conflict (hunt_id, user_id) do update set body = excluded.body, rating = excluded.rating, status = 'waiting', updated_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

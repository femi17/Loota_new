-- "Get help" in the game (owner, 23 Dec 2026: "just the get help button. the issue should be sent to the
-- support@playloota.com"). Each request is emailed to support; a copy is kept here too, so nothing is lost if the
-- email can't go (Resend's daily limit). Server only: written and read with the secret key.

create table public.help_requests (
  id          bigint generated always as identity primary key,
  user_id     uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  message     text not null check (length(message) between 1 and 2000),
  stuck       boolean not null default false, -- "I'm stuck in the hunt right now"
  hunt_id     uuid references public.hunts (id) on delete set null,
  key_n       int,     -- the key they were going for
  lng         double precision,
  lat         double precision,
  mode        text,    -- walk, bike, car…
  device      text,    -- the browser's own description, and the screen size
  emailed     boolean not null default false
);

create index help_requests_user_created on public.help_requests (user_id, created_at desc);

alter table public.help_requests enable row level security;
-- (no policies: players can't read or write it from the browser)

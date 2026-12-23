-- Replies to help requests (owner, 23 Dec 2026: "I will share it with you their message so you can reply them via
-- resend. Resend does not have reply"). scripts/support-reply.mjs sends the reply from support@playloota.com and
-- records it here.
alter table public.help_requests
  add column replied_at timestamptz,
  add column reply text;

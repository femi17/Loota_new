-- Calls /api/hunt/reminders every 10 minutes (src/lib/reminders.ts). The route only sends what reminders_due() lists.
select cron.schedule(
  'hunt-reminders',
  '*/10 * * * *',
  $$select net.http_get(url := 'https://www.playloota.com/api/hunt/reminders', timeout_milliseconds := 60000)$$
);

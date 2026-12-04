-- Postgres regular expressions allow at most 255 repeats: {1,300} made every link fail. The path part is now {1,255}.
alter table public.hunts drop constraint if exists hunts_stream_url_check;
alter table public.hunts add constraint hunts_stream_url_check
  check (stream_url is null or stream_url ~ '^https://([a-z0-9-]+\.)?(youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com)/[^\s<>"]{1,255}$');

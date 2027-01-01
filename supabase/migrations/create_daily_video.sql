-- Daily short video per article + where it was published.
-- Used by scripts/daily_video.py (cron .github/workflows/daily_video.yml).
-- Apply BEFORE enabling the workflow: the script writes these columns/tables.

-- 1. The vertical (9:16) clip made from an article. Kept apart from
--    posts.video_url, which is the 16:9 cover slot that replaces the hero image.
alter table public.posts
  add column if not exists short_video_url  text,
  add column if not exists video_script     jsonb,
  add column if not exists video_created_at timestamptz;

create index if not exists posts_video_created_at_idx
  on public.posts (video_created_at);

-- 2. One row per (post, platform). status: posted | failed | skipped.
--    Unique so a re-run never posts the same clip twice to one platform.
create table if not exists public.social_posts (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts(id) on delete cascade,
  platform    text not null check (platform in ('youtube','facebook','instagram','tiktok')),
  status      text not null check (status in ('posted','failed','skipped')),
  external_id text,
  url         text,
  error       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (post_id, platform)
);

alter table public.social_posts enable row level security;
-- No policies: service role only (the cron), same as the other bookkeeping tables.

-- 3. Rotating OAuth refresh tokens (TikTok returns a new one on refresh, and a
--    GitHub secret cannot be updated from inside a run). Service role only.
create table if not exists public.social_credentials (
  platform      text primary key,
  refresh_token text not null,
  updated_at    timestamptz not null default now()
);

alter table public.social_credentials enable row level security;

-- 4. Public bucket for the clips (the blog page and the platforms fetch them by URL).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 52428800, array['video/mp4'])
on conflict (id) do nothing;

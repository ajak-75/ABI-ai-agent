-- ABI 한장 홈페이지 + 예약 서버 (기존 komi-diary 프로젝트 재사용)
-- Supabase Dashboard > SQL Editor에 이 파일 전체를 붙여넣고 Run 하세요.
-- 여러 번 실행해도 기존 홈페이지와 예약은 지워지지 않습니다.

create extension if not exists pgcrypto;

create table if not exists public.abi_sites (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  owner_token_hash text not null,
  payload jsonb not null default '{}'::jsonb,
  photo_url text,
  og_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.abi_reservations (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.abi_sites(id) on delete cascade,
  customer_name text not null,
  phone text not null,
  reservation_date date not null,
  reservation_time time not null,
  note text not null default '',
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists abi_reservations_site_created_idx
  on public.abi_reservations (site_id, created_at desc);

create index if not exists abi_reservations_site_status_idx
  on public.abi_reservations (site_id, status, reservation_date, reservation_time);

alter table public.abi_sites enable row level security;
alter table public.abi_reservations enable row level security;

-- 앱과 손님은 테이블을 직접 읽지 않습니다. Edge Function만 주인 확인 후 접근합니다.
revoke all on public.abi_sites from anon, authenticated;
revoke all on public.abi_reservations from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'abi-home-images',
  'abi-home-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

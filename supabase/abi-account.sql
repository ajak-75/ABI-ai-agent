-- ABI 구글 계정에 묶기 (기존 komi-diary 프로젝트 재사용)
-- Supabase Dashboard > SQL Editor에 이 파일 전체를 붙여넣고 Run 하세요.
-- 여러 번 실행해도 기존 보관 자료는 지워지지 않습니다.
--
-- 앱은 Edge Function을 거치지 않고, 로그인한 본인 JWT로 이 테이블만
-- 직접 읽고 쓴다. RLS가 본인 행만 열어준다.

create table if not exists public.abi_account_backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.abi_account_backups enable row level security;

revoke all on public.abi_account_backups from anon;
grant select, insert, update on public.abi_account_backups to authenticated;

drop policy if exists abi_account_backups_select_own on public.abi_account_backups;
create policy abi_account_backups_select_own
  on public.abi_account_backups
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists abi_account_backups_insert_own on public.abi_account_backups;
create policy abi_account_backups_insert_own
  on public.abi_account_backups
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists abi_account_backups_update_own on public.abi_account_backups;
create policy abi_account_backups_update_own
  on public.abi_account_backups
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

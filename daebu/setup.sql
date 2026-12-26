-- 대부장부 · Supabase 설정 (SQL Editor에 통째로 붙여 넣고 Run 한 번)
-- 여러 번 실행해도 안전합니다.
-- 단, setup-multi.sql(여러 업체용)을 돌린 뒤에는 이 파일을 다시 돌리면 업체 구분이 풀리므로 아래에서 막습니다.
do $$ begin if to_regclass('public.orgs') is not null then raise exception '여러 업체용으로 이미 바꾼 서버입니다. setup-multi.sql을 쓰세요.'; end if; end $$;

-- 1) 사용자(관리자·직원) 목록
create table if not exists public.members (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  name       text not null default '',
  role       text not null default 'staff' check (role in ('owner','staff')),
  active     boolean not null default false,
  stopped    boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2) 장부 자료 (고객·대출·수납·상담·매도·회사설정)
create table if not exists public.docs (
  col        text not null,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (col, id)
);
alter table public.docs replica identity full;
alter table public.members add column if not exists stopped boolean not null default false;

-- 3) 권한 확인 함수
-- 2단계 인증(휴대폰 인증 앱 6자리 번호)까지 마친 로그인만 인정
create or replace function public.mfa_ok() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select public.mfa_ok() and exists (select 1 from public.members where user_id = auth.uid() and active)
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select public.mfa_ok() and exists (select 1 from public.members where user_id = auth.uid() and active and role = 'owner')
$$;
-- 관리자가 직원의 2단계 인증을 초기화 (휴대폰 분실·교체 때). 그 직원은 다음 로그인 때 새로 등록
create or replace function public.reset_mfa(target uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_owner() then raise exception '관리자만 할 수 있습니다'; end if;
  delete from auth.mfa_factors where user_id = target;
end $$;

-- 4) 가입하면 자동으로 목록에 추가. 맨 처음 가입한 사람이 관리자, 그 뒤는 승인 대기 직원
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare first boolean;
begin
  perform pg_advisory_xact_lock(424242);
  select not exists (select 1 from public.members) into first;
  insert into public.members (user_id, email, name, role, active)
  values (new.id, new.email, coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1)),
          case when first then 'owner' else 'staff' end, first)
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5) 저장 시각·저장한 사람은 서버가 기록
create or replace function public.docs_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  -- 직원은 처음 등록한 사람(createdBy)과 자료 번호를 바꿀 수 없음 (남의 자료를 자기 것으로 바꿔 지우는 것을 막음)
  if tg_op = 'UPDATE' and auth.uid() is not null
     and (new.col <> old.col or new.id <> old.id or new.data->'createdBy' is distinct from old.data->'createdBy')
     and not public.is_owner() then
    if new.col <> old.col or new.id <> old.id then raise exception '자료 번호는 바꿀 수 없습니다' using errcode = '42501'; end if;
    new.data := case when old.data ? 'createdBy' then jsonb_set(new.data, '{createdBy}', old.data->'createdBy') else new.data - 'createdBy' end;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before insert or update on public.docs
  for each row execute function public.docs_touch();

-- 6) 마지막 관리자는 지우거나 직원으로 바꿀 수 없음, 사용자는 이메일·가입일을 못 바꿈
create or replace function public.members_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.email := old.email; new.created_at := old.created_at; new.user_id := old.user_id;
  end if;
  if old.role = 'owner' and old.active
     and (tg_op = 'DELETE' or new.role <> 'owner' or not new.active)
     and not exists (select 1 from public.members
                     where role = 'owner' and active and user_id <> old.user_id) then
    raise exception '관리자가 최소 한 명은 있어야 합니다';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists members_guard on public.members;
create trigger members_guard before update or delete on public.members
  for each row execute function public.members_guard();

-- 7) 행 단위 권한 (RLS)
alter table public.members enable row level security;
alter table public.docs    enable row level security;

drop policy if exists m_select on public.members;
drop policy if exists m_update on public.members;
drop policy if exists m_delete on public.members;
create policy m_select on public.members for select to authenticated
  using (user_id = auth.uid() or public.is_member());
create policy m_update on public.members for update to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy m_delete on public.members for delete to authenticated
  using (public.is_owner() and user_id <> auth.uid());

drop policy if exists d_select on public.docs;
drop policy if exists d_insert on public.docs;
drop policy if exists d_update on public.docs;
drop policy if exists d_delete on public.docs;
create policy d_select on public.docs for select to authenticated
  using (public.is_member());
create policy d_insert on public.docs for insert to authenticated
  with check (public.is_member() and (col <> 'settings' or public.is_owner()));
create policy d_update on public.docs for update to authenticated
  using (public.is_member() and (col <> 'settings' or public.is_owner()))
  with check (public.is_member() and (col <> 'settings' or public.is_owner()));
create policy d_delete on public.docs for delete to authenticated
  using (public.is_owner() or (public.is_member() and col <> 'settings' and data->>'createdBy' = auth.uid()::text));

revoke all on public.docs, public.members from anon, authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant select, update, delete on public.members to authenticated;
grant execute on function public.is_member(), public.is_owner(), public.mfa_ok(), public.reset_mfa(uuid) to authenticated;

-- 8) 실시간 반영
do $$ begin
  begin alter publication supabase_realtime add table public.docs;    exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.members; exception when duplicate_object then null; end;
end $$;

-- 9) 변경 기록: 수정·삭제 전 내용을 서버에 남김 (관리자만 볼 수 있고, 아무도 고치거나 지울 수 없음)
create table if not exists public.docs_history (
  hid      bigserial primary key,
  col      text not null,
  id       text not null,
  op       text not null,
  old_data jsonb,
  at       timestamptz not null default now(),
  by_user  uuid
);
create index if not exists docs_history_doc on public.docs_history (col, id, at desc);
create or replace function public.docs_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.docs_history (col, id, op, old_data, by_user)
  values (old.col, old.id, tg_op, old.data, auth.uid());
  return null;
end $$;
drop trigger if exists docs_log on public.docs;
create trigger docs_log after update or delete on public.docs
  for each row execute function public.docs_log();
alter table public.docs_history enable row level security;
drop policy if exists h_select on public.docs_history;
create policy h_select on public.docs_history for select to authenticated using (public.is_owner());
revoke all on public.docs_history from anon, authenticated;
grant select on public.docs_history to authenticated;
revoke all on sequence public.docs_history_hid_seq from anon, authenticated;

-- 10) 함수는 로그인한 사람만 부를 수 있게
revoke execute on function public.is_member(), public.is_owner(), public.mfa_ok(), public.reset_mfa(uuid) from anon, public;
revoke execute on function public.handle_new_user(), public.docs_touch(), public.members_guard(), public.docs_log() from anon, authenticated, public;

-- 대부장부 · 여러 업체가 함께 쓰는 구조로 바꾸기 (판매 준비용)
-- 순서: 1) Supabase에서 백업  2) 시험용 프로젝트에 setup.sql → 이 파일을 먼저 돌려 확인  3) 실제 프로젝트에 Run
-- 지금 장부는 모두 '첫 업체'(운영 업체)로 들어가고, 다른 업체와는 서버에서 완전히 나뉩니다. 여러 번 실행해도 안전합니다.
begin;

-- 1) 업체
create table if not exists public.orgs (
  id         uuid primary key default gen_random_uuid(),
  name       text not null default '',
  code       text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  active     boolean not null default false,
  host       boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists orgs_one_host on public.orgs (host) where host;
insert into public.orgs (name, active, host)
  select coalesce((select data->>'name' from public.docs where col = 'settings' and id = 'company' limit 1), '운영 업체'), true, true
  where not exists (select 1 from public.orgs);

-- 2) 지금 자료를 운영 업체로 (기본값으로 채우므로 수정 기록·알림이 쏟아지지 않음)
do $$ declare h uuid; begin
  select id into h from public.orgs where host;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='members' and column_name='org_id') then
    execute format('alter table public.members add column org_id uuid not null default %L references public.orgs(id)', h);
    alter table public.members alter column org_id drop default;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='docs' and column_name='org_id') then
    execute format('alter table public.docs add column org_id uuid not null default %L', h);
    alter table public.docs drop constraint docs_pkey;
    alter table public.docs add primary key (org_id, col, id);
  end if;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='docs_history' and column_name='org_id') then
    execute format('alter table public.docs_history add column org_id uuid not null default %L', h);
    alter table public.docs_history alter column org_id drop default;
  end if;
end $$;
create index if not exists docs_org_time on public.docs (org_id, updated_at);
create index if not exists docs_history_org on public.docs_history (org_id, hid desc);
create index if not exists members_org on public.members (org_id);

-- 3) 권한 확인: 로그인한 사람의 업체. 2단계 인증·승인·업체 이용 중이 모두 맞아야 값이 나옴
create or replace function public.my_org() returns uuid
language sql stable security definer set search_path = public as $$
  select m.org_id from public.members m join public.orgs o on o.id = m.org_id
  where public.mfa_ok() and m.user_id = auth.uid() and m.active and o.active
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$ select public.my_org() is not null $$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and org_id = public.my_org() and role = 'owner')
$$;
create or replace function public.is_host() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_owner() and exists (select 1 from public.orgs where id = public.my_org() and host)
$$;
alter table public.docs alter column org_id set default public.my_org();

-- 4) 저장할 때 업체는 서버가 정하고, 나중에 옮길 수 없음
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
  if tg_op = 'UPDATE' then new.org_id := old.org_id;
  elsif auth.uid() is not null then new.org_id := public.my_org(); end if;
  new.updated_at := now(); new.updated_by := auth.uid();
  return new;
end $$;
create or replace function public.docs_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.docs_history (org_id, col, id, op, old_data, by_user) values (old.org_id, old.col, old.id, tg_op, old.data, auth.uid());
  return null;
end $$;

-- 5) 가입: 초대 코드가 있으면 그 업체 직원, 업체 이름을 적으면 새 업체(운영자 승인 대기), 둘 다 없으면 운영 업체 직원 대기
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare meta jsonb := coalesce(new.raw_user_meta_data, '{}'); o uuid; r text := 'staff'; a boolean := false;
  cd text := upper(regexp_replace(coalesce(meta->>'join_code', ''), '\s', '', 'g')); nm text := left(trim(coalesce(meta->>'org_name', '')), 60);
begin
  perform pg_advisory_xact_lock(424242);
  if cd <> '' then
    select id into o from public.orgs where code = cd;
    if o is null then raise exception 'bad_join_code'; end if;
  elsif nm <> '' then
    insert into public.orgs (name) values (nm) returning id into o; r := 'owner'; a := true;
  else
    select id into o from public.orgs where host;
    if not exists (select 1 from public.members where org_id = o) then r := 'owner'; a := true; end if;
  end if;
  insert into public.members (user_id, email, name, role, active, org_id)
  values (new.id, new.email, left(coalesce(nullif(trim(meta->>'name'), ''), split_part(new.email, '@', 1)), 40), r, a, o)
  on conflict (user_id) do nothing;
  return new;
end $$;
create or replace function public.members_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.email := old.email; new.created_at := old.created_at; new.user_id := old.user_id; new.org_id := old.org_id;
  end if;
  if old.role = 'owner' and old.active
     and (tg_op = 'DELETE' or new.role <> 'owner' or not new.active)
     and not exists (select 1 from public.members where org_id = old.org_id and role = 'owner' and active and user_id <> old.user_id) then
    raise exception '관리자가 최소 한 명은 있어야 합니다';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create or replace function public.reset_mfa(target uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_owner() or not exists (select 1 from public.members where user_id = target and org_id = public.my_org()) then raise exception '관리자만 할 수 있습니다'; end if;
  delete from auth.mfa_factors where user_id = target;
end $$;

-- 6) 행 단위 권한: (select …)로 감싸 질의마다 한 번만 확인 → 자료가 많아도 빠름
drop policy if exists m_select on public.members; drop policy if exists m_update on public.members; drop policy if exists m_delete on public.members;
create policy m_select on public.members for select to authenticated using (user_id = (select auth.uid()) or org_id = (select public.my_org()));
create policy m_update on public.members for update to authenticated using (org_id = (select public.my_org()) and (select public.is_owner())) with check (org_id = (select public.my_org()) and (select public.is_owner()));
create policy m_delete on public.members for delete to authenticated using (org_id = (select public.my_org()) and (select public.is_owner()) and user_id <> (select auth.uid()));
drop policy if exists d_select on public.docs; drop policy if exists d_insert on public.docs; drop policy if exists d_update on public.docs; drop policy if exists d_delete on public.docs;
create policy d_select on public.docs for select to authenticated using (org_id = (select public.my_org()));
create policy d_insert on public.docs for insert to authenticated with check (org_id = (select public.my_org()) and (col <> 'settings' or (select public.is_owner())));
create policy d_update on public.docs for update to authenticated using (org_id = (select public.my_org()) and (col <> 'settings' or (select public.is_owner()))) with check (org_id = (select public.my_org()) and (col <> 'settings' or (select public.is_owner())));
create policy d_delete on public.docs for delete to authenticated using (org_id = (select public.my_org()) and ((select public.is_owner()) or (col <> 'settings' and data->>'createdBy' = (select auth.uid())::text)));
drop policy if exists h_select on public.docs_history;
create policy h_select on public.docs_history for select to authenticated using (org_id = (select public.my_org()) and (select public.is_owner()));

-- 7) 접속 기록 (누가 언제 어디서 들어왔는지, 엑셀·백업을 받았는지. 고치거나 지울 수 없음)
create table if not exists public.access_log (
  id bigserial primary key, org_id uuid not null, user_id uuid not null, at timestamptz not null default now(), kind text not null, ip text, ua text
);
create index if not exists access_log_org on public.access_log (org_id, id desc);
alter table public.access_log enable row level security;
drop policy if exists a_select on public.access_log;
create policy a_select on public.access_log for select to authenticated using (org_id = (select public.my_org()) and (select public.is_owner()));
create or replace function public.log_access(kind text) returns void
language plpgsql security definer set search_path = public as $$
declare h json := nullif(current_setting('request.headers', true), '')::json; o uuid := public.my_org();
begin
  if o is null then return; end if;
  insert into public.access_log (org_id, user_id, kind, ip, ua) values (o, auth.uid(), left(kind, 40), left(split_part(h->>'x-forwarded-for', ',', 1), 60), left(h->>'user-agent', 200));
end $$;

-- 8) 업체 정보·운영자용 업체 관리 (운영자도 다른 업체의 고객 자료는 볼 수 없음: 이름과 건수만)
alter table public.orgs enable row level security;
create or replace function public.my_org_info() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('name', o.name, 'active', o.active, 'host', o.host, 'code', case when m.role = 'owner' and m.active then o.code end)
  from public.members m join public.orgs o on o.id = m.org_id where m.user_id = auth.uid()
$$;
create or replace function public.org_list() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_host() then raise exception '권한이 없습니다' using errcode = '42501'; end if;
  return (select coalesce(json_agg(x order by x.active, x.created_at desc), '[]') from (
    select o.id, o.name, o.active, o.created_at, o.host, (select count(*) from public.members m where m.org_id = o.id) as people,
      (select string_agg(m.email, ', ') from public.members m where m.org_id = o.id and m.role = 'owner') as owner from public.orgs o) x);
end $$;
create or replace function public.org_set(target uuid, on_off boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_host() then raise exception '권한이 없습니다' using errcode = '42501'; end if;
  update public.orgs set active = on_off where id = target and not host;
end $$;
create or replace function public.new_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
begin
  if not public.is_owner() then raise exception '권한이 없습니다' using errcode = '42501'; end if;
  update public.orgs set code = c where id = public.my_org(); return c;
end $$;
create or replace function public.daebu_mode(code_in text default '') returns int
language sql stable security definer set search_path = public as $$
  select case when code_in <> '' and not exists (select 1 from public.orgs where code = upper(regexp_replace(code_in, '\s', '', 'g'))) then 0 else 2 end
$$;

revoke all on public.orgs, public.access_log from anon, authenticated;
grant select on public.access_log to authenticated;
revoke execute on function public.my_org(), public.is_member(), public.is_owner(), public.is_host(), public.log_access(text), public.my_org_info(), public.org_list(), public.org_set(uuid, boolean), public.new_code(), public.reset_mfa(uuid), public.docs_touch(), public.docs_log(), public.handle_new_user(), public.members_guard(), public.daebu_mode(text) from anon, public;
grant execute on function public.my_org(), public.is_member(), public.is_owner(), public.is_host(), public.log_access(text), public.my_org_info(), public.org_list(), public.org_set(uuid, boolean), public.new_code(), public.reset_mfa(uuid) to authenticated;
grant execute on function public.daebu_mode(text) to anon, authenticated;
commit;

-- 대부장부 · 계좌&전화 복사 화면(/pay)용 읽기 기능. 여러 번 실행해도 안전합니다. setup.sql 또는 setup-multi.sql 뒤에 돌립니다.
-- 손님은 로그인하지 않으므로 누구나 부를 수 있지만, 업체의 무작위 번호(payId, 80비트)를 알아야 하고
-- 상호·고른 계좌 하나·고른 전화 하나만 돌려줍니다. 고객·대출 자료는 읽지 않습니다.
-- k = payId 16자 + 계좌 자리(0~5) + 전화 자리(0~5)
-- 링크 번호(payId)의 주인: 먼저 쓴 업체 하나만. 다른 업체가 같은 번호를 저장하면 그 번호는 빼고 저장해,
-- 손님 링크에 남의 계좌가 나오지 않게 합니다. 이 표는 아무도 직접 읽거나 고칠 수 없습니다.
create table if not exists public.pay_ids (pay_id text primary key, org text not null);
alter table public.pay_ids enable row level security;
revoke all on public.pay_ids from public, anon, authenticated;
create or replace function public.pay_claim() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p text := new.data->>'payId'; o text := coalesce(to_jsonb(new)->>'org_id', ''); w text;
begin
  if new.col <> 'settings' or new.id <> 'company' or p is null then return new; end if;
  insert into public.pay_ids (pay_id, org) values (p, o) on conflict (pay_id) do nothing;
  select x.org into w from public.pay_ids x where x.pay_id = p;
  if w is distinct from o then new.data := new.data - 'payId'; end if;
  return new;
end $$;
revoke all on function public.pay_claim() from public, anon, authenticated;
-- 이미 쓰는 번호 등록. 두 업체가 같은 번호를 쓰고 있으면 누구 것인지 알 수 없어 등록하지 않습니다(링크가 계좌를 보여 주지 않음).
insert into public.pay_ids (pay_id, org)
  select d.data->>'payId', min(coalesce(to_jsonb(d)->>'org_id', '')) from public.docs d
  where d.col = 'settings' and d.id = 'company' and d.data->>'payId' is not null
  group by 1 having count(*) = 1
  on conflict (pay_id) do nothing;
-- 업체 구분을 넣으며 비어 있던 주인을 채움(한 업체용 서버를 여러 업체용으로 바꾼 뒤 다시 돌릴 때)
update public.pay_ids x set org = to_jsonb(d)->>'org_id' from public.docs d
  where x.org = '' and d.col = 'settings' and d.id = 'company' and d.data->>'payId' = x.pay_id and to_jsonb(d)->>'org_id' is not null;
drop trigger if exists docs_pay_claim on public.docs;
create trigger docs_pay_claim before insert or update on public.docs for each row execute function public.pay_claim();

create or replace function public.pay_card(k text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare s jsonb; a text; t text;
begin
  if k is null or k !~ '^[a-z2-9]{16}[0-5][0-5]$' then return null; end if;
  select d.data into s from public.pay_ids x join public.docs d
    on d.col = 'settings' and d.id = 'company' and coalesce(to_jsonb(d)->>'org_id', '') = x.org and d.data->>'payId' = x.pay_id
    where x.pay_id = left(k, 16);
  if s is null then return null; end if;
  a := coalesce(s->'banks'->>(substr(k, 17, 1)::int), case when substr(k, 17, 1) = '0' then s->>'bank' end);
  t := coalesce(s->'tels'->>(substr(k, 18, 1)::int), s->>'tel');
  if coalesce(a, '') = '' then return null; end if;
  return json_build_object('name', s->>'name', 'bank', a, 'tel', t);
end $$;
revoke all on function public.pay_card(text) from public;
grant execute on function public.pay_card(text) to anon, authenticated;

-- 대부장부 · 계좌&전화 복사 화면(/pay)용 읽기 기능. 여러 번 실행해도 안전합니다. setup.sql 또는 setup-multi.sql 뒤에 돌립니다.
-- 손님은 로그인하지 않으므로 누구나 부를 수 있지만, 업체의 무작위 번호(payId, 80비트)를 알아야 하고
-- 상호·고른 계좌 하나·고른 전화 하나만 돌려줍니다. 고객·대출 자료는 읽지 않습니다.
-- k = payId 16자 + 계좌 자리(0~5) + 전화 자리(0~5)
create or replace function public.pay_card(k text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare s jsonb; a text; t text;
begin
  if k is null or k !~ '^[a-z2-9]{16}[0-5][0-5]$' then return null; end if;
  select d.data into s from public.docs d where d.col = 'settings' and d.id = 'company' and d.data->>'payId' = left(k, 16) limit 1;
  if s is null then return null; end if;
  a := coalesce(s->'banks'->>(substr(k, 17, 1)::int), case when substr(k, 17, 1) = '0' then s->>'bank' end);
  t := coalesce(s->'tels'->>(substr(k, 18, 1)::int), s->>'tel');
  if coalesce(a, '') = '' then return null; end if;
  return json_build_object('name', s->>'name', 'bank', a, 'tel', t);
end $$;
revoke all on function public.pay_card(text) from public;
grant execute on function public.pay_card(text) to anon, authenticated;
